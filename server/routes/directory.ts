import type { Express } from 'express';
import * as cheerio from 'cheerio';
import { axiosInstance, cleanDuplicateTitle } from '../shared';
import type { DirectoryUnit } from '../../src/data/phoneDirectoryData';

export function registerDirectoryRoutes(app: Express) {
// --- CAMPUS MODULES API ENDPOINTS ---

const DEFAULT_PHONEBOOK: any[] = [
  { id: 'pb-1', name: 'Rektörlük Santral', title: 'Santral', role: 'Genel İletişim', department: 'Rektörlük', phone: '0348 814 26 66', extension: '1000', email: 'rimer@kilis.edu.tr' },
  { id: 'pb-2', name: 'Öğrenci İşleri Daire Başkanlığı', title: 'Daire Başkanlığı', role: 'Öğrenci Hizmetleri', department: 'Öğrenci İşleri', phone: '0348 814 26 66', extension: '6461', email: 'ogrenciisleri@kilis.edu.tr' },
  { id: 'pb-3', name: 'Sağlık Kültür ve Spor Daire Bşk (SKS)', title: 'Daire Başkanlığı', role: 'Yemekhane & Kulüpler & Spor', department: 'SKS Daire Bşk.', phone: '0348 814 26 66', extension: '5050', email: 'sks@kilis.edu.tr' },
  { id: 'pb-4', name: 'Merkez Kütüphane Danışma', title: 'Kütüphane Şube Md.', role: 'Kitap & Veritabanı Danışma', department: 'Kütüphane Daire Bşk.', phone: '0348 814 26 66', extension: '4160', email: 'kutuphane@kilis.edu.tr' },
  { id: 'pb-5', name: 'Bilgi İşlem Daire Başkanlığı', title: 'Teknik Destek', role: 'Eduroam Wi-Fi & E-Posta Destek', department: 'Bilgi İşlem', phone: '0348 814 26 66', extension: '1313', email: 'bilgiislem@kilis.edu.tr' },
  { id: 'pb-6', name: 'Kampüs Güvenlik Amirliği', title: 'Güvenlik', role: 'Kampüs Güvenlik & Nizamiye', department: 'İdari ve Mali İşler', phone: '0348 814 26 66', extension: '1111', email: 'guvenlik@kilis.edu.tr' },
  { id: 'pb-7', name: 'K7AÜ Uygulama Oteli (Konukevi)', title: 'Resepsiyon', role: 'Oda Rezervasyon & Konaklama', department: 'Sosyal Tesisler', phone: '0348 814 26 66', extension: '7000', email: 'kiyuotel@kilis.edu.tr' },
  { id: 'pb-8', name: 'Mediko-Sosyal Sağlık Merkezi', title: 'Sağlık Merkezi', role: 'Öğrenci & Personel Sağlık', department: 'SKS Sağlık Şb.', phone: '0348 814 26 66', extension: '5064', email: 'mediko@kilis.edu.tr' },
  { id: 'pb-9', name: 'Erasmus & Dış İlişkiler Ofisi', title: 'Koordinatörlük', role: 'Öğrenci Değişim Programları', department: 'Uluslararası İlişkiler', phone: '0348 814 26 66', extension: '1450', email: 'erasmus@kilis.edu.tr' },
  { id: 'pb-10', name: 'Kariyer Planlama Uygulama Merkezi', title: 'KARMER', role: 'Staj ve Kariyer Danışmanlığı', department: 'Kariyer Merkezi', phone: '0348 814 26 66', extension: '1520', email: 'karmer@kilis.edu.tr' }
];

app.get('/api/phonebook', async (req, res) => {
  try {
    const query = ((req.query.q || req.query.search || '') as string).trim();
    if (!query) {
      return res.json(DEFAULT_PHONEBOOK);
    }

    const response = await axiosInstance.get(`https://www.kilis.edu.tr/tr/iletisim/telefon-rehberi?search=${encodeURIComponent(query)}`, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'text/html'
      }
    });

    const $ = cheerio.load(response.data);
    const results: any[] = [];

    // Parse phonebook items from HTML
    $('table tr, .phone-book-row, div[class*="phone-item"]').each((idx, el) => {
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (!text || text.length < 5) return;

      // Check if it looks like a person row
      if (text.includes('Dahili') || text.includes('Telefon') || text.includes('Ünvan') || text.includes('E-posta')) {
        let name = $(el).find('strong, h4, h5, .name, [class*="title"]').first().text().trim();
        if (!name) {
          const parts = text.split(/(Ünvan:|Görev:|Telefon:|Dahili:|E-posta:)/);
          name = parts[0]?.trim() || `Personel ${idx + 1}`;
        }

        const unvanMatch = text.match(/Ünvan:\s*([^G|T|D|E]+?)(?=Görev|Telefon|Dahili|E-posta|$)/i);
        const gorevMatch = text.match(/Görev:\s*([^T|D|E]+?)(?=Telefon|Dahili|E-posta|$)/i);
        const telefonMatch = text.match(/Telefon:\s*([+0-9\s]{8,20})/i);
        const dahiliMatch = text.match(/Dahili:\s*([0-9]{3,6})/i);
        const epostaMatch = text.match(/E-posta:\s*([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+)/i);

        results.push({
          id: `pb-search-${idx}`,
          name: name.replace(/\s+/g, ' ').trim(),
          title: unvanMatch ? unvanMatch[1].trim() : 'Personel / Akademisyen',
          role: gorevMatch ? gorevMatch[1].trim() : '',
          department: 'Kilis 7 Aralık Üniversitesi',
          phone: telefonMatch ? telefonMatch[1].trim() : '0348 814 26 66',
          extension: dahiliMatch ? dahiliMatch[1].trim() : '',
          email: epostaMatch ? epostaMatch[1].trim() : ''
        });
      }
    });

    if (results.length > 0) {
      return res.json(results);
    }

    // Filter default directory if search didn't return web rows
    const qLower = query.toLowerCase();
    const filteredDefaults = DEFAULT_PHONEBOOK.filter(p => 
      p.name.toLowerCase().includes(qLower) || 
      p.role.toLowerCase().includes(qLower) || 
      p.department.toLowerCase().includes(qLower) ||
      p.extension.includes(qLower)
    );

    res.json(filteredDefaults.length > 0 ? filteredDefaults : results);
  } catch (error) {
    console.error('Phonebook fetch error:', error);
    const query = ((req.query.q || req.query.search || '') as string).toLowerCase();
    const filtered = DEFAULT_PHONEBOOK.filter(p => p.name.toLowerCase().includes(query) || p.department.toLowerCase().includes(query));
    res.json(filtered.length > 0 ? filtered : DEFAULT_PHONEBOOK);
  }
});

// --- YENİ TELEFON REHBERİ SİSTEMİ (https://www.kilis.edu.tr/tr/iletisim/telefon-rehberi) ---
let memoryPhoneDirectory: DirectoryUnit[] | null = null;
async function getMemoryPhoneDirectory(): Promise<DirectoryUnit[]> {
  if (!memoryPhoneDirectory) {
    const mod = await import('../../src/data/phoneDirectoryData');
    memoryPhoneDirectory = [...mod.PHONE_DIRECTORY_DATA];
  }
  return memoryPhoneDirectory;
}

app.get('/api/phone-directory', async (req, res) => {
  try {
    const q = ((req.query.q || req.query.search || '') as string).toLowerCase().trim();
    const category = ((req.query.category || '') as string).toLowerCase().trim();
    const unitId = ((req.query.unitId || req.query.department_id || '') as string).trim();
    const subDeptId = ((req.query.subDeptId || req.query.sub_department_id || '') as string).trim();

    let list = await getMemoryPhoneDirectory();

    if (category && category !== 'all' && category !== 'tümü') {
      list = list.filter(u => u.category.toLowerCase() === category);
    }

    if (unitId) {
      list = list.filter(u => u.id === unitId);
    }

    if (subDeptId && unitId) {
      list = list.map(u => ({
        ...u,
        sections: u.sections.filter(s => s.subDepartmentId === subDeptId || s.id === subDeptId)
      }));
    }

    if (q) {
      list = list.map(unit => {
        const matchesUnitName = unit.name.toLowerCase().includes(q);
        const filteredSections = unit.sections.map(sec => {
          const matchesSecHeader = sec.fullHeader.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q);
          const filteredContacts = sec.contacts.filter(c => {
            return (
              c.name.toLowerCase().includes(q) ||
              (c.title && c.title.toLowerCase().includes(q)) ||
              (c.role && c.role.toLowerCase().includes(q)) ||
              (c.extension && c.extension.includes(q)) ||
              (c.email && c.email.toLowerCase().includes(q)) ||
              (c.phone && c.phone.includes(q))
            );
          });

          if (matchesSecHeader) return sec;
          if (filteredContacts.length > 0) return { ...sec, contacts: filteredContacts };
          return null;
        }).filter(Boolean) as typeof unit.sections;

        if (matchesUnitName) return unit;
        if (filteredSections.length > 0) return { ...unit, sections: filteredSections };
        return null;
      }).filter(Boolean) as DirectoryUnit[];
    }

    const totalContacts = list.reduce((acc, u) => acc + u.sections.reduce((sAcc, s) => sAcc + s.contacts.length, 0), 0);

    res.json({
      success: true,
      totalUnits: list.length,
      totalContacts,
      data: list
    });
  } catch (err: any) {
    console.error('Phone directory error:', err);
    const fallbackData = await getMemoryPhoneDirectory().catch(() => []);
    res.status(500).json({ success: false, error: err.message, data: fallbackData });
  }
});

const phoneUnitSyncTimeMap: Record<string, number> = {};

app.get('/api/phone-directory/sync', async (req, res) => {
  try {
    const phoneDirectory = await getMemoryPhoneDirectory();
    const unitId = ((req.query.unitId || req.query.department_id || '') as string).trim();
    const isForce = req.query.force === 'true';
    if (!unitId) {
      return res.json({ success: true, message: 'Veriler güncel', data: phoneDirectory });
    }

    // Sunucu koruması: Son 30 dakika içinde çekilmişse ve zorlanmıyorsa bellekteki veriyi sun
    const lastSync = phoneUnitSyncTimeMap[unitId] || 0;
    const isFresh = (Date.now() - lastSync) < (30 * 60 * 1000);
    const existingUnit = phoneDirectory.find(u => u.id === unitId);
    if (!isForce && isFresh && existingUnit && existingUnit.sections && existingUnit.sections.length > 0) {
      return res.json({
        success: true,
        message: 'Önbellekten sunuldu (sunucu koruması aktif)',
        data: existingUnit,
        cached: true
      });
    }

    const targetUrl = `https://www.kilis.edu.tr/tr/iletisim/telefon-rehberi?department_id=${encodeURIComponent(unitId)}`;
    const response = await axiosInstance.get(targetUrl, { timeout: 9000 });
    phoneUnitSyncTimeMap[unitId] = Date.now();
    const $ = cheerio.load(response.data);

    const subs: any[] = [];
    $('#phone-book-sub-department-select option').each((j, opt) => {
      const sVal = $(opt).attr('value');
      const sName = cleanDuplicateTitle($(opt).text());
      if (sVal && sName && !sName.includes('-- Bölüm Seçiniz --')) {
        let shortDeptName = sName;
        if (sName.includes(' - ')) {
          shortDeptName = sName.split(' - ').slice(1).join(' - ').trim();
        }
        subs.push({ id: sVal, fullName: sName, name: shortDeptName });
      }
    });

    const sections: any[] = [];
    $('.phone-book-container').each((cIdx, cEl) => {
      const headerText = cleanDuplicateTitle($(cEl).find('.phone-book-header span:not(.phone-book-header-toggle)').text());
      const contacts: any[] = [];
      $(cEl).find('.phone-book-row').each((rIdx, rEl) => {
        const name = cleanDuplicateTitle($(rEl).find('.phone-book-name-inner').text()) || cleanDuplicateTitle($(rEl).find('.phone-book-name').text());
        if (!name) return;

        const link = $(rEl).find('.phone-book-link-text').attr('href') || '';
        const unvan = cleanDuplicateTitle($(rEl).find('[data-type=unvan] .phone-book-info-value').text());
        const gorev = cleanDuplicateTitle($(rEl).find('[data-type=gorev] .phone-book-info-value').text());
        const telefon = cleanDuplicateTitle($(rEl).find('[data-type=telefon] .phone-book-info-value').text()) || '0 (348) 814 26 66';
        const email = cleanDuplicateTitle($(rEl).find('[data-type=email] .phone-book-info-value a').text()) || cleanDuplicateTitle($(rEl).find('[data-type=email] .phone-book-info-value').text());
        const dahili = cleanDuplicateTitle($(rEl).find('[data-type=dahili] .phone-book-info-value').text());

        contacts.push({
          id: `${unitId}-${cIdx}-${rIdx}`,
          name,
          title: unvan,
          role: gorev,
          phone: telefon,
          extension: dahili,
          email,
          profileUrl: link || undefined
        });
      });

      if (contacts.length > 0) {
        let sectionTitle = headerText;
        if (headerText.includes(' - ')) {
          sectionTitle = headerText.split(' - ').slice(1).join(' - ').trim();
        }
        sections.push({
          id: `sec-${unitId}-${cIdx}`,
          fullHeader: headerText,
          title: sectionTitle,
          contacts
        });
      }
    });

    // Update in memory directory
    const existingIdx = phoneDirectory.findIndex(u => u.id === unitId);
    if (existingIdx >= 0 && sections.length > 0) {
      phoneDirectory[existingIdx].subDepartments = subs.length > 0 ? subs : phoneDirectory[existingIdx].subDepartments;
      phoneDirectory[existingIdx].sections = sections;
      return res.json({ success: true, count: sections.reduce((acc, s) => acc + s.contacts.length, 0), unit: phoneDirectory[existingIdx] });
    }

    res.json({ success: true, message: 'Birim kadrosu senkronize edildi.' });
  } catch (err: any) {
    console.warn('Phone directory sync error:', err.message);
    res.json({ success: false, error: err.message });
  }
});

// --- AKADEMİK & İDARİ PERSONEL VERİ YÖNETİMİ & CANLI SENKRONİZASYON ---
let syncedStaffData: any[] | null = null;
let staffFacultiesListCache: any[] | null = null;
async function ensureStaffLoaded() {
  if (!syncedStaffData || !staffFacultiesListCache) {
    const mod = await import('../../src/data/staffData');
    if (!syncedStaffData) syncedStaffData = [...mod.ACADEMIC_STAFF_DATA];
    if (!staffFacultiesListCache) staffFacultiesListCache = mod.STAFF_FACULTIES_LIST;
  }
  return { staff: syncedStaffData, faculties: staffFacultiesListCache };
}
const facultyStaffSyncTimeMap: Record<string, number> = {};
let globalStaffLastSync = Date.now();

// Helper to scrape a single faculty live
async function scrapeFacultyStaffLive(facultyOption: { id: string; name: string; shortName: string; sourceUrl?: string; category?: string }): Promise<any[]> {
  const { staff: currentStaff } = await ensureStaffLoaded();
  if (!facultyOption.sourceUrl || !facultyOption.sourceUrl.startsWith('http')) return [];
  try {
    const res = await axiosInstance.get(facultyOption.sourceUrl, { timeout: 8500 });
    const $ = cheerio.load(res.data);
    const parsedStaff: any[] = [];
    const base = facultyOption.sourceUrl.split('/tr')[0];

    $('.staff-card').each((idx, el) => {
      const nameEl = $(el).find('.staff-card-name');
      const fullName = nameEl.text().trim();
      if (!fullName || fullName.length < 3) return;

      const email = $(el).find('.staff-card-email').text().trim();
      const role = $(el).find('.staff-card-title').text().trim();
      let img = $(el).find('.staff-card-img img').attr('src') || '';
      if (img && !img.startsWith('http')) {
        img = `${base}${img.startsWith('/') ? '' : '/'}${img}`;
      }

      let dept = $(el).closest('.accordion-item').find('.accordion-item-header, .accordion-header').first().text().replace(/[+\-\s]+/g, ' ').trim();
      if (!dept) dept = 'Dekanlık / Bölüm';

      let yokUrl = $(el).find('.staff-card-social a[href*="yok.gov.tr"]').attr('href');
      let scholarUrl = $(el).find('.staff-card-social a[href*="scholar.google"]').attr('href');
      let orcidUrl = $(el).find('.staff-card-social a[href*="orcid.org"]').attr('href');
      let publonsUrl = $(el).find('.staff-card-social a[href*="webofscience"], .staff-card-social a[href*="publons"]').attr('href');

      const titleMatch = fullName.match(/^(Prof\.\s*Dr\.|Doç\.\s*Dr\.|Doc\.\s*Dr\.|Dr\.\s*Öğr\.\s*Üyesi|Dr\.\s*Ogr\.\s*Uyesi|Öğr\.\s*Gör\.\s*Dr\.|Ogr\.\s*Gor\.\s*Dr\.|Öğr\.\s*Gör\.|Ogr\.\s*Gor\.|Arş\.\s*Gör\.\s*Dr\.|Ars\.\s*Gor\.\s*Dr\.|Arş\.\s*Gör\.|Ars\.\s*Gor\.|Uzm\.|Dr\.)/i);
      const title = titleMatch ? titleMatch[1] : '';
      const name = title ? fullName.replace(title, '').trim() : fullName;

      // Preserve existing research URLs if live card does not include them
      const existing = currentStaff.find(s => 
        (email && s.email && s.email.toLowerCase() === email.toLowerCase()) ||
        (s.name && name && s.name.trim().toLowerCase() === name.trim().toLowerCase())
      );
      if (existing) {
        if (!yokUrl && existing.yokUrl) yokUrl = existing.yokUrl;
        if (!scholarUrl && existing.scholarUrl) scholarUrl = existing.scholarUrl;
        if (!orcidUrl && existing.orcidUrl) orcidUrl = existing.orcidUrl;
        if (!publonsUrl && existing.publonsUrl) publonsUrl = existing.publonsUrl;
        if (!img && existing.image) img = existing.image;
      }

      parsedStaff.push({
        id: `staff-${facultyOption.id}-${idx}`,
        fullName,
        title: title || 'Öğretim Elemanı',
        name,
        role: role || 'Öğretim Üyesi',
        facultyId: facultyOption.id,
        facultyName: facultyOption.name,
        facultyShortName: facultyOption.shortName,
        department: dept,
        email,
        image: img || undefined,
        sourceUrl: facultyOption.sourceUrl,
        yokUrl,
        scholarUrl,
        orcidUrl,
        publonsUrl,
        unitCategory: facultyOption.category
      });
    });

    return parsedStaff;
  } catch (err: any) {
    console.warn(`Staff live scrape notice for ${facultyOption.name}:`, err.message);
    return [];
  }
}

// Background Sync Schedule: Staggered, gentle background sync every 4 hours for stale faculties
let backgroundSyncIndex = 0;

setInterval(async () => {
  const { faculties, staff } = await ensureStaffLoaded();
  const syncableFaculties = faculties.filter((f: any) => f.id !== 'all' && f.sourceUrl);
  if (syncableFaculties.length === 0) return;
  const fac = syncableFaculties[backgroundSyncIndex % syncableFaculties.length];
  backgroundSyncIndex++;

  const lastTime = facultyStaffSyncTimeMap[fac.id] || 0;
  // If not synced in last 7 days
  if (Date.now() - lastTime > 7 * 24 * 60 * 60 * 1000) {
    try {
      const fresh = await scrapeFacultyStaffLive(fac);
      if (fresh.length > 0) {
        syncedStaffData = staff.filter(s => s.facultyId.toLowerCase() !== fac.id.toLowerCase()).concat(fresh);
        facultyStaffSyncTimeMap[fac.id] = Date.now();
        globalStaffLastSync = Date.now();
      }
    } catch {}
  }
}, 4 * 60 * 60 * 1000);

// On-demand staff sync endpoint
app.all(['/api/staff/sync'], async (req, res) => {
  try {
    const { faculties, staff } = await ensureStaffLoaded();
    const syncableFaculties = faculties.filter((f: any) => f.id !== 'all' && f.sourceUrl);
    const facultyId = ((req.query.faculty || req.body?.faculty || 'all') as string).toLowerCase().trim();
    const isForce = req.query.force === 'true' || req.body?.force === true;
    
    // Find target faculty
    const targetFac = faculties.find((f: any) => f.id.toLowerCase() === facultyId && f.id !== 'all');
    
    if (targetFac && targetFac.sourceUrl) {
      const lastTime = facultyStaffSyncTimeMap[targetFac.id] || 0;
      const isFresh = (Date.now() - lastTime) < (30 * 60 * 1000); // 30 dakika sunucu koruması
      const existingStaff = staff.filter(s => s.facultyId.toLowerCase() === targetFac.id.toLowerCase());

      // Sunucu koruması: Son 30 dakika içinde çekilmişse ve zorlanmıyorsa bellekteki veriyi sun
      if (!isForce && isFresh && existingStaff.length > 0) {
        return res.json({
          success: true,
          facultyId: targetFac.id,
          facultyName: targetFac.name,
          count: existingStaff.length,
          lastSyncTime: lastTime,
          data: existingStaff,
          cached: true
        });
      }

      const freshStaff = await scrapeFacultyStaffLive(targetFac);
      if (freshStaff.length > 0) {
        // Replace this faculty's staff in syncedStaffData
        syncedStaffData = (syncedStaffData || staff).filter(s => s.facultyId.toLowerCase() !== targetFac.id.toLowerCase()).concat(freshStaff);
        facultyStaffSyncTimeMap[targetFac.id] = Date.now();
        globalStaffLastSync = Date.now();

        return res.json({
          success: true,
          facultyId: targetFac.id,
          facultyName: targetFac.name,
          count: freshStaff.length,
          lastSyncTime: facultyStaffSyncTimeMap[targetFac.id],
          data: freshStaff
        });
      }
    }

    // If 'all' or fallback, actively scrape key faculties live in parallel so title promotions are updated
    if (facultyId === 'all') {
      const primaryFaculties = syncableFaculties.slice(0, 8);
      await Promise.allSettled(primaryFaculties.map(async (fac: any) => {
        try {
          const fresh = await scrapeFacultyStaffLive(fac);
          if (fresh.length > 0) {
            syncedStaffData = (syncedStaffData || staff).filter(s => s.facultyId.toLowerCase() !== fac.id.toLowerCase()).concat(fresh);
            facultyStaffSyncTimeMap[fac.id] = Date.now();
          }
        } catch {}
      }));
      globalStaffLastSync = Date.now();
    }

    const finalStaff = syncedStaffData || staff;
    res.json({
      success: true,
      facultyId: 'all',
      count: finalStaff.length,
      lastSyncTime: globalStaffLastSync,
      data: finalStaff
    });
  } catch (error: any) {
    console.error('Staff sync error:', error);
    res.status(500).json({ success: false, error: error.message || 'Senkronizasyon hatası' });
  }
});

// Primary staff query endpoint
app.get('/api/staff', async (req, res) => {
  try {
    const faculty = ((req.query.faculty || 'all') as string).toLowerCase().trim();
    const department = ((req.query.department || 'all') as string).toLowerCase().trim();
    const category = ((req.query.category || 'all') as string).toLowerCase().trim();
    const q = ((req.query.q || req.query.search || '') as string).toLowerCase().trim();

    const { staff } = await ensureStaffLoaded();
    let list = staff;

    if (category && category !== 'all' && category !== 'tümü') {
      list = list.filter(s => s.unitCategory && s.unitCategory.toLowerCase() === category);
    }

    if (faculty && faculty !== 'all' && faculty !== 'tümü') {
      list = list.filter(s => s.facultyId.toLowerCase() === faculty);
    }

    if (department && department !== 'all' && department !== 'tümü') {
      list = list.filter(s => s.department.toLowerCase().includes(department));
    }

    if (q) {
      list = list.filter(s => 
        s.fullName.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.facultyName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    }

    res.json(list);
  } catch (error) {
    console.error('Staff API error:', error);
    const { staff } = await ensureStaffLoaded().catch(() => ({ staff: [] }));
    res.json(staff);
  }
});
}
