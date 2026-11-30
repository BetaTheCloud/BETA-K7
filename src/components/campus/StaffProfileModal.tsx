import { useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  UserCheck,
  X,
  Users,
  Award,
  GraduationCap,
  Globe,
  BookOpen,
  Mail,
  ArrowLeft,
  ExternalLink
} from '../icons/AdaptiveIcon';
import { AcademicStaffMember } from '../../types';

interface StaffProfileModalProps {
  staff: AcademicStaffMember | null;
  staffList: AcademicStaffMember[];
  onClose: () => void;
}

export default function StaffProfileModal({ staff, staffList, onClose }: StaffProfileModalProps) {
  const staffProfileData = useMemo(() => {
    if (!staff) return null;
    const related = staffList.filter(
      (s) =>
        (s.email && staff.email && s.email.toLowerCase() === staff.email.toLowerCase()) ||
        (s.name && staff.name && s.name.trim().toLowerCase() === staff.name.trim().toLowerCase())
    );
    if (related.length === 0) related.push(staff);

    const rolesSet = new Set<string>();
    const departmentsSet = new Set<string>();
    const facultiesSet = new Set<string>();
    const disciplinesSet = new Set<string>();
    const adminDutiesSet = new Set<string>();

    let yok = staff.yokUrl;
    let scholar = staff.scholarUrl;
    let orcid = staff.orcidUrl;
    let publons = staff.publonsUrl;
    let img = staff.image;
    let phone = staff.phone;

    for (const r of related) {
      if (r.role) rolesSet.add(r.role);
      if (r.department) departmentsSet.add(r.department);
      if (r.facultyName) facultiesSet.add(r.facultyName);
      if (r.yokUrl && !yok) yok = r.yokUrl;
      if (r.scholarUrl && !scholar) scholar = r.scholarUrl;
      if (r.orcidUrl && !orcid) orcid = r.orcidUrl;
      if (r.publonsUrl && !publons) publons = r.publonsUrl;
      if (r.image && !img) img = r.image;
      if (r.phone && !phone) phone = r.phone;

      if (r.academicDiscipline) {
        disciplinesSet.add(r.academicDiscipline);
      } else if (
        r.role &&
        (r.role.includes('Anabilim Dalı') ||
          r.role.includes('Ana Bilim Dalı') ||
          r.role.includes('Bilim Dalı') ||
          r.role.includes('Program'))
      ) {
        disciplinesSet.add(r.role);
      }

      if (r.administrativeDuty) {
        adminDutiesSet.add(r.administrativeDuty);
      } else if (
        r.role &&
        (r.role.includes('Dekan') ||
          r.role.includes('Bölüm Başkanı') ||
          r.role.includes('Müdür') ||
          r.role.includes('Rektör') ||
          r.role.includes('Koordinatör') ||
          r.role.includes('Başkan')) &&
        !r.role.includes('Öğretim Üyesi')
      ) {
        adminDutiesSet.add(r.role);
      }
    }

    return {
      staff,
      related,
      allRoles: Array.from(rolesSet),
      allDepartments: Array.from(departmentsSet),
      allFaculties: Array.from(facultiesSet),
      disciplines: Array.from(disciplinesSet),
      adminDuties: Array.from(adminDutiesSet),
      yokUrl: yok,
      scholarUrl: scholar,
      orcidUrl: orcid,
      publonsUrl: publons,
      image: img,
      phone
    };
  }, [staff, staffList]);

  useEffect(() => {
    if (!staff) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [staff, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {staff && staffProfileData && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-modal-title"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div
            className="fixed inset-0 transition-opacity bg-transparent"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="bg-[#182730] text-white border border-white/20 rounded-3xl w-full max-w-md max-h-[90vh] my-auto flex flex-col shadow-2xl relative z-10 overflow-hidden"
            style={{ contain: 'layout' }}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-30 px-3.5 py-2.5 sm:px-4 sm:py-3 bg-gradient-to-r from-[#8a2a43] to-[#681c30] border-b border-white/10 shrink-0 shadow-sm flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-rose-100 font-semibold tracking-wide truncate">
                <UserCheck className="w-3.5 h-3.5 shrink-0 text-white" />
                <span id="staff-modal-title" className="truncate">
                  Akademik Personel & Bilim Dalı
                </span>
              </div>

              <button
                onClick={onClose}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white/90 hover:text-white transition-all cursor-pointer border border-white/10 flex items-center justify-center shrink-0"
                aria-label="Kapat"
                title="Kapat (ESC)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="p-3.5 sm:p-4 space-y-3.5 overflow-y-auto overscroll-contain flex-1 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent bg-[#182730]"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              <div className="relative rounded-2xl overflow-hidden bg-stone-900/80 border border-white/10 flex items-center justify-center min-h-[240px] max-h-[44vh] shadow-inner">
                {staffProfileData.image ? (
                  <img
                    src={staffProfileData.image}
                    alt={staff.fullName}
                    className="w-full h-full object-contain max-h-[44vh] rounded-2xl"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="py-16 flex flex-col items-center justify-center text-stone-400">
                    <Users className="w-16 h-16 mb-2 opacity-60 text-amber-400" />
                    <span className="text-xs font-semibold">Resmi Fotoğraf Bulunamadı</span>
                  </div>
                )}
              </div>

              <div className="space-y-1 text-center">
                <span className="inline-block px-3 py-0.5 rounded-lg text-xs font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 shadow-xs">
                  {staff.title}
                </span>
                <h3 className="font-display font-extrabold text-lg sm:text-xl text-white mt-1 leading-tight">
                  {staff.name}
                </h3>
              </div>

              {staffProfileData.adminDuties.length > 0 && (
                <div className="p-3 bg-amber-500/15 border border-amber-500/30 rounded-2xl space-y-1.5 shadow-xs">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>İdari Görev & Konum</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {staffProfileData.adminDuties.map((duty, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-100 font-bold text-xs border border-amber-500/40 shadow-xs"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0"></span>
                        <span>{duty}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl space-y-2 shadow-xs">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Akademik Bilim Dalı & Bölüm Bilgileri</span>
                </div>

                <div className="space-y-1.5 text-xs">
                  {staffProfileData.disciplines.length > 0 && (
                    <div className="bg-white/10 p-2.5 rounded-xl border border-amber-500/25 shadow-xs">
                      <span className="text-[10px] text-white/60 font-semibold block uppercase tracking-wide">
                        Bilim / Anabilim Dalı:
                      </span>
                      <div className="mt-0.5 font-bold text-amber-300 text-xs sm:text-sm">
                        {staffProfileData.disciplines.join(' • ')}
                      </div>
                    </div>
                  )}

                  <div className="bg-white/10 p-2.5 rounded-xl border border-white/10 shadow-xs">
                    <span className="text-[10px] text-white/60 font-semibold block uppercase tracking-wide">
                      Görev Yaptığı Bölüm & Fakülte:
                    </span>
                    <div className="mt-0.5 font-semibold text-white/90 text-xs">
                      {staffProfileData.allDepartments.join(' • ')} &bull; {staff.facultyName}
                    </div>
                  </div>
                </div>
              </div>

              {(staffProfileData.yokUrl ||
                staffProfileData.scholarUrl ||
                staffProfileData.orcidUrl ||
                staffProfileData.publonsUrl) && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    Akademik Ağlar
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {staffProfileData.yokUrl && (
                      <a
                        href={staffProfileData.yokUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/30 flex items-center justify-center gap-1.5 text-center transition-all group font-bold text-[11px]"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                        <span>YÖK Akademik</span>
                      </a>
                    )}
                    {staffProfileData.scholarUrl && (
                      <a
                        href={staffProfileData.scholarUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-200 border border-blue-500/30 flex items-center justify-center gap-1.5 text-center transition-all group font-bold text-[11px]"
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
                        <span>Google Scholar</span>
                      </a>
                    )}
                    {staffProfileData.orcidUrl && (
                      <a
                        href={staffProfileData.orcidUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-lime-500/20 hover:bg-lime-500/30 text-lime-200 border border-lime-500/30 flex items-center justify-center gap-1.5 text-center transition-all group font-bold text-[11px]"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-lime-400" />
                        <span>ORCID</span>
                      </a>
                    )}
                    {staffProfileData.publonsUrl && (
                      <a
                        href={staffProfileData.publonsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/30 flex items-center justify-center gap-1.5 text-center transition-all group font-bold text-[11px]"
                      >
                        <Award className="w-3.5 h-3.5 text-purple-400" />
                        <span>Web of Science</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {staff.email && (
                <div className="p-2.5 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between text-xs">
                  <a
                    href={`mailto:${staff.email}`}
                    className="text-stone-300 hover:text-amber-300 flex items-center gap-1.5 truncate font-mono text-[11px] transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{staff.email}</span>
                  </a>
                </div>
              )}
            </div>

            <div className="sticky bottom-0 z-30 px-3.5 py-2 sm:px-4 sm:py-2.5 bg-[#132028] border-t border-white/10 flex items-center justify-between gap-2 shrink-0 shadow-lg">
              <button
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/15 active:scale-95 text-stone-200 rounded-xl text-xs font-bold transition-all border border-white/10 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-stone-300" />
                <span>Geri Dön</span>
              </button>

              {staff.sourceUrl && (
                <a
                  href={staff.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#8a2a43] hover:bg-[#722237] active:scale-95 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#8a2a43]/25 shrink-0"
                >
                  <span>Resmi Profil</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
