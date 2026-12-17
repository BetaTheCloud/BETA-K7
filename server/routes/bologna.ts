import type { Express } from 'express';
import qs from 'qs';
import * as cheerio from 'cheerio';
import { axiosInstance } from '../shared';

export function registerBolognaRoutes(app: Express) {
  let cachedFaculties: Record<string, any> = {};
  let cachedFacultiesTime: Record<string, number> = {};
  const CACHE_FAC_TTL = 3600 * 1000; // 1 hour

  const cachedCourseDetails: Record<string, { data: any; time: number }> = {};
  const CACHE_DETAIL_TTL = 3600 * 1000; // 1 hour

  app.get('/api/bologna/faculties', async (req, res) => {
    try {
      const type = (req.query.type as string) || 'lis';
      if (!['myo', 'lis', 'yls', 'dok'].includes(type)) {
        return res.status(400).json({ error: 'Invalid type parameter' });
      }

      if (
        cachedFacultiesTime[type] &&
        Date.now() - cachedFacultiesTime[type] < CACHE_FAC_TTL &&
        cachedFaculties[type]
      ) {
        return res.json(cachedFaculties[type]);
      }

      const response = await axiosInstance.get(
        `https://obs.kilis.edu.tr/oibs/bologna/unitSelection.aspx?type=${type}&lang=tr`
      );
      const $ = cheerio.load(response.data);
      const faculties: any[] = [];

      $('a[data-bs-toggle="collapse"]').each((i, el) => {
        const facName = $(el).text().trim();
        const targetId = $(el).attr('href');

        const departments: any[] = [];
        const collapseDiv = targetId && targetId.startsWith('#') ? $(targetId) : null;
        if (collapseDiv && collapseDiv.length) {
          collapseDiv.find('.list-group-item a').each((j, depEl) => {
            const depName = $(depEl).text().trim();
            const depHref = $(depEl).attr('href');
            const m = depHref?.match(/curSunit=(\d+)/);
            if (m) {
              departments.push({ id: `dep-${m[1]}`, name: depName, href: depHref, sUnitId: m[1] });
            }
          });
        }

        if (departments.length > 0) {
          faculties.push({ id: `fac-${type}-${i}`, name: facName, departments });
        }
      });

      cachedFaculties[type] = faculties;
      cachedFacultiesTime[type] = Date.now();
      res.json(faculties);
    } catch (error) {
      const type = (req.query.type as string) || 'lis';
      if (cachedFaculties[type]) {
        return res.json(cachedFaculties[type]);
      }
      console.error('Faculties fetch error', error);
      res.status(500).json({ error: 'Failed to fetch faculties' });
    }
  });

  app.get('/api/bologna/courses', async (req, res) => {
    try {
      const sUnitId = typeof req.query.sunit === 'string' ? req.query.sunit.trim() : '';
      if (!/^\d{1,10}$/.test(sUnitId)) {
        return res.status(400).json({ error: 'Invalid sunit parameter' });
      }

      const response = await axiosInstance.get(
        `https://obs.kilis.edu.tr/oibs/bologna/progCourses.aspx?lang=tr&curSunit=${sUnitId}`
      );
      const $ = cheerio.load(response.data);
      const courses: any[] = [];
      let currentSemester = 1;

      $('tr').each((i, el) => {
        const codeLink = $(el).find('a[id*="btnDersKod_"]');

        // Only inspect non-course header rows for semester headings so courses containing "Hazırlık" in their title do not reset currentSemester.
        if (codeLink.length === 0) {
          const text = $(el).text().replace(/\s+/g, ' ').trim();
          const lowerText = text.toLocaleLowerCase('tr-TR');
          if (
            text.includes('Yarıyıl Ders Planı') ||
            (lowerText.includes('hazırlık') &&
              (lowerText.includes('ders planı') ||
                lowerText.includes('sınıf') ||
                lowerText.includes('yarıyıl')))
          ) {
            if (lowerText.includes('hazırlık')) {
              currentSemester = 0;
            } else {
              const m = text.match(/(\d+)\.\s*Yarıyıl/i);
              if (m) currentSemester = parseInt(m[1], 10);
            }
          }
          return;
        }

        const code = codeLink.text().trim();
        const idNum = (codeLink.attr('id') || '').split('_').pop();

        let detailTarget = '';
        const detailBtn = $(el).find('a[id*="btnDersAyrinti_"]');
        const onclickAttr = detailBtn.attr('onclick') || codeLink.attr('onclick') || '';
        const prolizCourseMatch = onclickAttr.match(/prolizOpenCourseDetails\(\s*['"]?(\d+)['"]?\s*\)/i);
        if (prolizCourseMatch) {
          detailTarget = `course:${prolizCourseMatch[1]}`;
        } else if (detailBtn.length > 0) {
          const href = detailBtn.attr('href') || '';
          const m = href.match(/__doPostBack\('([^']*)'/);
          if (m) {
            detailTarget = m[1];
          }
        }

        const name = $(el).find(`span[id*="lblDersAd_"]`).text().trim();
        const ects = $(el).find(`span[id*="lblAKTS_"]`).text().trim();
        const type = $(el).find(`span[id*="Label5_"]`).text().trim();
        const creditStr = $(el).find(`span[id*="Label3_"]`).text().trim();

        courses.push({
          id: prolizCourseMatch ? `crs-${prolizCourseMatch[1]}` : `crs-${idNum || i}`,
          code,
          name,
          semester: currentSemester,
          ects: parseInt(ects, 10) || 0,
          credit: creditStr,
          type,
          language: 'Türkçe',
          description: 'Ders içeriği Bologna sisteminden alınmıştır.',
          outcomes: [],
          detailTarget,
          detailsLoaded: false
        });
      });

      res.json(courses);
    } catch (error) {
      console.error('Courses fetch error', error);
      res.status(500).json({ error: 'Failed to fetch courses' });
    }
  });

  function parseBolognaDetailHtml(html: string): {
    outcomes: string[];
    weeklyTopics: Array<{ week: number; topic: string }>;
    description: string;
    language?: string;
  } {
    const $2 = cheerio.load(html);
    const outcomes: string[] = [];
    const weeklyTopics: Array<{ week: number; topic: string }> = [];
    let courseAim = '';
    let courseContent = '';
    let language: string | undefined;

    // 1. Parse learning outcomes (#grdOgrenmeCiktilari or fallback matching table)
    const outcomeRows = $2('#grdOgrenmeCiktilari tr');
    if (outcomeRows.length > 0) {
      outcomeRows.each((_, tr) => {
        const tds = $2(tr).find('td');
        if (tds.length >= 2) {
          const num = $2(tds[0]).text().trim();
          const desc = $2(tds[1]).text().replace(/\s+/g, ' ').trim();
          if (num && !Number.isNaN(Number(num)) && desc) {
            outcomes.push(desc);
          }
        }
      });
    }

    // 2. Parse weekly topics (#grdDersKonu)
    const topicRows = $2('#grdDersKonu tr');
    if (topicRows.length > 0) {
      topicRows.each((_, tr) => {
        const tds = $2(tr).find('td');
        if (tds.length >= 2) {
          const weekStr = $2(tds[0]).text().trim();
          const topic = $2(tds[1]).text().replace(/\s+/g, ' ').trim();
          const weekNum = parseInt(weekStr, 10);
          if (!Number.isNaN(weekNum) && weekNum > 0 && topic) {
            weeklyTopics.push({ week: weekNum, topic });
          }
        }
      });
    }

    // 3. Parse course metadata (#dlDers rows: Dersin Amacı, Dersin İçeriği, Dersin Dili)
    $2('#dlDers tr').each((_, tr) => {
      const cells = $2(tr).children('td, th');
      if (cells.length >= 2) {
        const lbl = $2(cells[0]).text().replace(/\s+/g, ' ').trim();
        const val = $2(cells[1]).text().replace(/\s+/g, ' ').trim();
        if (!val || lbl.length > 48) return;
        if (lbl.includes('Dersin Amacı') && !courseAim) {
          courseAim = val;
        } else if (lbl.includes('Dersin İçeriği') && !courseContent) {
          courseContent = val;
        } else if (lbl.includes('Dersin Dili') && !language) {
          language = val;
        }
      }
    });

    // Fallback generic table scan if Proliz IDs differ on some legacy pages
    if (outcomes.length === 0 || weeklyTopics.length === 0 || (!courseAim && !courseContent)) {
      $2('table').each((_, tbl) => {
        const text = $2(tbl).text().trim();

        if (outcomes.length === 0 && text.includes('Sıra No') && text.includes('Açıklama') && !text.includes('Hafta')) {
          $2(tbl).find('tr').each((__, tr) => {
            const tds = $2(tr).find('td');
            if (tds.length >= 2) {
              const num = $2(tds[0]).text().trim();
              const desc = $2(tds[1]).text().replace(/\s+/g, ' ').trim();
              if (num && !Number.isNaN(Number(num)) && desc) {
                outcomes.push(desc);
              }
            }
          });
        }

        if (weeklyTopics.length === 0 && text.includes('Hafta') && text.includes('Konu') && text.includes('Ön Hazırlık')) {
          $2(tbl).find('tr').each((__, tr) => {
            const tds = $2(tr).find('td');
            if (tds.length >= 2) {
              const weekStr = $2(tds[0]).text().trim();
              const topic = $2(tds[1]).text().replace(/\s+/g, ' ').trim();
              const weekNum = parseInt(weekStr, 10);
              if (!Number.isNaN(weekNum) && weekNum > 0 && topic) {
                weeklyTopics.push({ week: weekNum, topic });
              }
            }
          });
        }

        if (!courseContent && text.includes('Dersin İçeriği') && !text.includes('Hafta')) {
          $2(tbl).find('tr').each((__, tr) => {
            const tds = $2(tr).children('td, th');
            if (tds.length >= 2) {
              const lbl = $2(tds[0]).text().trim();
              if (lbl.includes('Dersin İçeriği') && lbl.length < 40) {
                const val = $2(tds[1]).text().replace(/\s+/g, ' ').trim();
                if (val) courseContent = val;
              }
            }
          });
        }
      });
    }

    let description = 'Ders içeriği Bologna sisteminden alınmıştır.';
    if (courseAim && courseContent && courseAim !== courseContent) {
      description = `${courseAim}\n\nİçerik: ${courseContent}`;
    } else if (courseAim) {
      description = courseAim;
    } else if (courseContent) {
      description = courseContent;
    }

    return { outcomes, weeklyTopics, description, ...(language ? { language } : {}) };
  }

  app.get('/api/bologna/courseDetail', async (req, res) => {
    try {
      const sunit = typeof req.query.sunit === 'string' ? req.query.sunit.trim() : '';
      const target = typeof req.query.target === 'string' ? req.query.target.trim() : '';

      if (!/^\d{1,10}$/.test(sunit) || !target || target.length > 200) {
        return res.status(400).json({ error: 'Valid sunit and target are required' });
      }

      const cacheKey = `${sunit}:${target}`;
      const cached = cachedCourseDetails[cacheKey];
      if (cached && Date.now() - cached.time < CACHE_DETAIL_TTL) {
        return res.json(cached.data);
      }

      // Fast direct path for modern Proliz Bologna pages: target = "course:<id>"
      const directMatch = target.match(/^course:(\d{1,12})$/);
      if (directMatch) {
        const courseId = directMatch[1];
        const detailUrl = `https://obs.kilis.edu.tr/oibs/bologna/progCourseDetails.aspx?curCourse=${courseId}&lang=tr`;
        const detailRes = await axiosInstance.get(detailUrl);
        const parsed = parseBolognaDetailHtml(detailRes.data);
        cachedCourseDetails[cacheKey] = { data: parsed, time: Date.now() };
        return res.json(parsed);
      }

      // Legacy fallback: GET progCourses.aspx to resolve prolizOpenCourseDetails or perform PostBack with cookies
      const url = `https://obs.kilis.edu.tr/oibs/bologna/progCourses.aspx?lang=tr&curSunit=${sunit}`;
      const getRes = await axiosInstance.get(url);
      const $1 = cheerio.load(getRes.data);

      // Even if client passed an old cached PostBack target (e.g. grdBolognaDersler$ctl05$btnDersAyrinti),
      // try to resolve its Proliz course ID from the matching link's onclick attribute first!
      const matchingLink = $1('a[id*="btnDersAyrinti_"]').filter((_, el) => {
        const href = $1(el).attr('href') || '';
        return href.includes(`'${target}'`);
      });
      const resolvedOnclick = matchingLink.first().attr('onclick') || '';
      const resolvedCourseMatch = resolvedOnclick.match(/prolizOpenCourseDetails\(\s*['"]?(\d+)['"]?\s*\)/i);
      if (resolvedCourseMatch) {
        const detailUrl = `https://obs.kilis.edu.tr/oibs/bologna/progCourseDetails.aspx?curCourse=${resolvedCourseMatch[1]}&lang=tr`;
        const detailRes = await axiosInstance.get(detailUrl);
        const parsed = parseBolognaDetailHtml(detailRes.data);
        cachedCourseDetails[cacheKey] = { data: parsed, time: Date.now() };
        return res.json(parsed);
      }

      const cookies = Array.isArray(getRes.headers['set-cookie'])
        ? getRes.headers['set-cookie'].map((c: string) => c.split(';')[0]).join('; ')
        : '';

      const postData = {
        __EVENTTARGET: target,
        __EVENTARGUMENT: '',
        __VIEWSTATE: $1('#__VIEWSTATE').val() || '',
        __VIEWSTATEGENERATOR: $1('#__VIEWSTATEGENERATOR').val() || '',
        __EVENTVALIDATION: $1('#__EVENTVALIDATION').val() || ''
      };

      const postRes = await axiosInstance.post(url, qs.stringify(postData), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Referer: url,
          ...(cookies ? { Cookie: cookies } : {})
        }
      });

      const parsed = parseBolognaDetailHtml(postRes.data);
      cachedCourseDetails[cacheKey] = { data: parsed, time: Date.now() };
      res.json(parsed);
    } catch (error) {
      console.error('Course detail error:', error);
      res.status(500).json({ error: 'Failed to fetch course details' });
    }
  });
}
