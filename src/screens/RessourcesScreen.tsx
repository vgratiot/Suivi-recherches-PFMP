import React, { useEffect, useState } from 'react';
import { BookOpen, Check, CheckCircle2, Copy, Download, Eye, FileText, HelpCircle, PhoneCall } from 'lucide-react';
import { PdfFicheTarget, PdfViewerModal } from '../components/PdfViewerModal';
import { roleLabel, useApp } from '../context/AppContext';
import { ROLE_ORDER, USER_GUIDES } from '../data/userGuides';
import { RoleUtilisateur } from '../types';
import { downloadTextFile } from '../utils/helpers';
import { downloadAllUserGuidesDocx, downloadUserGuideDocx } from '../utils/userGuideDocxExport';

const FICHES_TECHNIQUES = [
  {
    id: 'fiche-1',
    numero: 1,
    badge: 'Fiche 1',
    titre: 'Rédiger son CV',
    pages: '4 pages • PDF',
    resume: 'Conseils sur le fond et la forme, exemples de présentation et fiche préparatoire pour structurer son CV.',
    url: '/assets/aistudio/FICHE_1-DRS-R_diger_son_CV_a70d9ccd.pdf',
    fileName: 'FICHE_1-DRS-Rediger_son_CV.pdf',
  },
  {
    id: 'fiche-2',
    numero: 2,
    badge: 'Fiche 2',
    titre: 'Rédiger sa lettre de motivation',
    pages: '4 pages • PDF',
    resume: 'Règles de rédaction sur le fond et la forme, exemples de mise en page et tableau préparatoire.',
    url: '/assets/aistudio/FICHE_2-DRS-R_diger_Lettre_de_motivation_6dae846a.pdf',
    fileName: 'FICHE_2-DRS-Rediger_Lettre_de_motivation.pdf',
  },
  {
    id: 'fiche-3',
    numero: 3,
    badge: 'Fiche 3',
    titre: 'Techniques de recherche de stage',
    pages: '4 pages • PDF',
    resume: 'Bilan des démarches administratives PFMP, sources pour identifier des entreprises et carte de prospection.',
    url: '/assets/aistudio/FICHE_3-DRS-Techniques_de_recherche_de_stage_3c96e154.pdf',
    fileName: 'FICHE_3-DRS-Techniques_de_recherche_de_stage.pdf',
  },
  {
    id: 'fiche-4',
    numero: 4,
    badge: 'Fiche 4',
    titre: 'Rédiger une adresse postale',
    pages: '2 pages • PDF',
    resume: 'Normes de présentation de l’enveloppe postale et contenu du dossier de candidature à envoyer.',
    url: '/assets/aistudio/FICHE_4-DRS-R_diger_une_adresse_postale_e8173699.pdf',
    fileName: 'FICHE_4-DRS-Rediger_une_adresse_postale.pdf',
  },
  {
    id: 'fiche-5',
    numero: 5,
    badge: 'Fiche 5',
    titre: 'Organisation des recherches et utilisation du lutin',
    pages: '1 page • PDF',
    resume: 'Calendrier des démarches sur 3 semaines et tableau de suivi des candidatures à conserver dans le lutin.',
    url: '/assets/aistudio/FICHE_5-DRS-Organisation_des_recherches_et_utilisation_du_lutin_01c5311c.pdf',
    fileName: 'FICHE_5-DRS-Organisation_des_recherches_et_lutin.pdf',
  },
  {
    id: 'fiche-6',
    numero: 6,
    badge: 'Fiche 6',
    titre: 'Appel téléphonique',
    pages: '2 pages • PDF',
    resume: 'Préparation matérielle et vocale, attitude pendant la conversation et argumentaire téléphonique type.',
    url: '/assets/aistudio/FICHE_6-DRS-Appel_t_l_phonique_d82baa09.pdf',
    fileName: 'FICHE_6-DRS-Appel_telephonique.pdf',
  },
  {
    id: 'fiche-7',
    numero: 7,
    badge: 'Fiche 7',
    titre: 'Entretien',
    pages: '2 pages • PDF',
    resume: 'Conseils avant et pendant l’entretien face au recruteur et fiche de préparation de sa présentation.',
    url: '/assets/aistudio/FICHE_7-DRS-Entretien_07bcd465.pdf',
    fileName: 'FICHE_7-DRS-Entretien.pdf',
  },
];

const MODELES_DOCUMENTS = [
  {
    id: 'mod-cv-mp3d',
    titre: 'Modèle de CV — Bac Pro MP3D',
    categorie: 'CV',
    resume: 'Structure adaptée aux bureaux d’études mécaniques :',
    contenu: `
Prénom NOM
Age
Adresse
Code postal - Commune

Tel. :
Mail : 

Formation de Baccalauréat Professionnel MP3D
MODELISATION ET PROTOTYPAGE 3D
 
ETUDES - DIPLOMES :    

20..-20... : Formation ................
20..-20.. :.............
20.. : Obtention ...........
20.. : Obtention ...........

EXPERIENCE PROFESSIONNELLE - STAGE :               
20.. : .................

COMPETENCES :
- Informatique: ..................
- Langues : .....................

CENTRES D’INTERETS :   
- ..............
`,
  },
  {
    id: 'mod-cv-cap',
    titre: 'Modèle de CV — CAP MF',
    categorie: 'CV',
    resume: 'Modèle clair valorisant les savoir-faire pratiques d’atelier, la lecture de plans et la ponctualité.',
    contenu: `   
Prénom NOM
Age
Adresse
Code postal - Commune

Tel. :
Mail :

FORMATION CAP MENUISIER FABRICANT

SAVOIR-FAIRE PRATIQUES
- Lecture de plans et prise de cotes
- Préparation de pièces et assemblage en atelier
- Utilisation des équipements dans le respect des règles de sécurité
- Rigueur, assiduité et esprit d’équipe

ETUDES - DIPLOMES :    

20..-20.. : Formation .......
20..-20.. :................
20..: Obtention ......
20..: Obtention ......

EXPERIENCE PROFESSIONNELLE - STAGE :               
20.. : ………………………………………
Tâches réalisées : .................

CENTRES D’INTERETS :   
- .....................

`,
  },
  {
    id: 'mod-lm-spontanee',
    titre: 'Lettre de motivation — Candidature spontanée',
    categorie: 'Lettre de motivation',
    resume: 'Trame à adapter avec la formation, le nom de l’entreprise, les dates de stage et le projet professionnel.',
    contenu: `
Prénom NOM						                NOM ENTREPRISE
Adresse							                  NOM DU RESPONSABLE
Code postal - Commune				          ADRESSE COMPLETE

								                    Commune, le ……………………
				

Objet : Candidature pour un stage en entreprise

Madame, Monsieur,

Paragraphe 1 … (Présentation et demande)

Actuellement élève en [Formation] au lycée Jules Verne de Château-Thierry, je prépare un diplôme préparant au métier de [métier]. Dans le cadre de ma formation, je dois effectuer une période de formation en milieu professionnel de [durée] semaines du [date] au [date].


Paragraphe 2… (L’entreprise, utilité du stage, Qualités et motivation)

Votre entreprise, reconnue dans le secteur [activité de l’entreprise], correspond pleinement à mon projet professionnel. Au cours de ma formation, j’ai acquis des bases solides en [compétences professionnelles].

Sérieux, motivé et désireux d’apprendre à vos côtés, je serais très heureux de pouvoir m’investir au sein de votre équipe et de contribuer à vos activités quotidiennes afin de compléter mes connaisances.


Paragraphe 3… (Conclusion, formule de politesse)

Je reste à votre disposition pour un entretien téléphonique ou une rencontre afin de vous présenter ma motivation.

Dans l'attente d'une réponse de votre part, je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.

Prénom Nom

P.J.: C.V. et document réponse`,
  },
];

const CONSEILS_RELANCE = [
  {
    titre: 'Quand relancer une entreprise ?',
    texte: 'Relancez systématiquement 7 à 10 jours après l’envoi ou le dépôt de vos documents. Au-delà de 10 jours sans réponse, l’application signale automatiquement la demande à relancer.',
  },
  {
    titre: 'Trame d’appel téléphonique de relance',
    texte:
      '« Bonjour, je m’appelle [Prénom Nom], élève en Bac Pro Modélisation et Prototypage 3D au LPO Jules Verne de Château-Thierry. Serait-il possible de parler avec le responsable du bureau d’études ?\nBonjour, je m’appelle [Prénom Nom], élève en Bac Pro Modélisation et Prototypage 3D au LPO Jules Verne de Château-Thierry. Je vous ai transmis ma candidature le [date] pour un stage du [date] au [date]. Avez-vous eu l’occasion de consulter mon CV et ma lettre de motivation ? ……….. »',
  },
  {
    titre: 'Message type de relance par email',
    texte: 'Objet : Relance – Candidature stage [Classe] ([Prénom Nom]). « Bonjour Madame/Monsieur, je me permets de revenir vers vous suite à ma candidature envoyée le [date]. Je reste très motivé pour rejoindre votre équipe sur la période du [date] au [date] et reste disponible pour tout renseignement complémentaire. »',
  },
];

const FICHES_ENTRETIEN = [
  {
    titre: 'Avant l’entretien : préparer son dossier',
    points: [
      'Imprimer un exemplaire de votre CV et de votre document réponse.',
      'Se renseigner sur les réalisations et les machines/logiciels de l’entreprise.',
      'Préparer quelques impressions ou photos de vos réalisation en cours (portfolio).',
    ],
  },
  {
    titre: 'Pendant l’entretien : questions fréquentes',
    points: [
      'Pourquoi avez-vous choisi la filière CAP ..... ou Bac Pro ...... ?',
      'Quels logiciels ou machines avez-vous déjà utilisés au lycée ?',
      'Quelles tâches souhaitez-vous découvrir pendant ce stage ?',
      'Êtes-vous autonome pour vos trajets aux horaires de l’entreprise ?',
    ],
  },
];

export const RessourcesScreen: React.FC = () => {
  const { currentUser, notify } = useApp();
  const [tab, setTab] = useState<'fiches' | 'modeles' | 'conseils' | 'notices'>('fiches');
  const [selectedGuideRole, setSelectedGuideRole] = useState<RoleUtilisateur>(
    currentUser?.role ?? 'eleve'
  );
  const [exportingGuideDocx, setExportingGuideDocx] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeFiche, setActiveFiche] = useState<PdfFicheTarget | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.role) {
      setSelectedGuideRole(currentUser.role);
    }
  }, [currentUser?.role]);

  const isStaffUser = Boolean(currentUser && currentUser.role !== 'eleve');
  const effectiveGuideRole: RoleUtilisateur = isStaffUser ? selectedGuideRole : 'eleve';
  const activeGuide = USER_GUIDES[effectiveGuideRole];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      notify('Modèle copié dans le presse-papiers.', 'success');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      notify('Copie impossible : utilisez le bouton Télécharger.', 'error');
    }
  };

  const handleDownloadPdf = async (fiche: PdfFicheTarget) => {
    setDownloadingId(fiche.id);
    try {
      const res = await fetch(fiche.url, { credentials: 'same-origin' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) {
        throw new Error('Réponse inattendue');
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fiche.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      notify('Téléchargement impossible pour le moment.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#192F59]">Ressources d’aide</h1>
        <p className="mt-1 text-sm text-slate-600">
          Modèles de CV et lettres de motivation, conseils de relance et fiches d’entretien.
        </p>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('fiches')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'fiches' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Fiches techniques
        </button>
        <button
          type="button"
          onClick={() => setTab('modeles')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'modeles' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Modèles de CV &amp; Lettres
        </button>
        <button
          type="button"
          onClick={() => setTab('conseils')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'conseils' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Relances &amp; Entretien
        </button>
        <button
          type="button"
          onClick={() => setTab('notices')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'notices' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Notices d’utilisation
        </button>
      </div>

      {/* Fiches techniques PDF */}
      {tab === 'fiches' && (
        <div className="space-y-3">
          {FICHES_TECHNIQUES.map((fiche) => (
            <div
              key={fiche.id}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#192F59]/10 text-sm font-bold text-[#192F59]">
                  {fiche.numero}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#27874B]">{fiche.badge}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500">{fiche.pages}</span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">{fiche.titre}</h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{fiche.resume}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveFiche(fiche)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex-1 sm:flex-none"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Consulter</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(fiche)}
                  disabled={downloadingId === fiche.id}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#27874B] px-3 py-2 text-xs font-medium text-white hover:bg-[#1F723E] disabled:opacity-50 flex-1 sm:flex-none"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{downloadingId === fiche.id ? 'Téléchargement…' : 'Télécharger'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modèles CV / Lettres */}
      {tab === 'modeles' && (
        <div className="space-y-4">
          {MODELES_DOCUMENTS.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-[#27874B]">{m.categorie}</span>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">{m.titre}</h2>
                  <p className="text-xs text-slate-600 mt-1">{m.resume}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(m.id, m.contenu)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex-1 sm:flex-none"
                  >
                    {copiedId === m.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedId === m.id ? 'Copié' : 'Copier'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(`${m.id}.txt`, m.contenu)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#27874B] px-3 py-2 text-xs font-medium text-white hover:bg-[#1F723E] flex-1 sm:flex-none"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Télécharger</span>
                  </button>
                </div>
              </div>
              <pre className="mt-4 whitespace-pre-wrap break-words rounded-lg bg-slate-50 border border-slate-200 p-3.5 sm:p-4 text-xs text-slate-700 font-sans leading-relaxed">
                {m.contenu}
              </pre>
            </div>
          ))}
        </div>
      )}

      {/* Conseils relances et fiches entretien */}
      {tab === 'conseils' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <PhoneCall className="h-4 w-4 text-[#192F59]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Conseils de relance et messages types</h2>
            </div>
            <div className="space-y-4">
              {CONSEILS_RELANCE.map((c, idx) => (
                <div key={idx} className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-[#192F59]">{c.titre}</h3>
                  <p className="mt-1.5 text-xs text-slate-700 leading-relaxed whitespace-pre-line">{c.texte}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <BookOpen className="h-4 w-4 text-[#192F59]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Fiches de préparation à l’entretien</h2>
            </div>
            <div className="space-y-4">
              {FICHES_ENTRETIEN.map((f, idx) => (
                <div key={idx} className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-[#192F59]">{f.titre}</h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                    {f.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <FileText className="h-3.5 w-3.5 text-[#27874B] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Notices d'utilisation selon le profil utilisateur */}
      {tab === 'notices' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#192F59]">
                <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-semibold">
                  {isStaffUser
                    ? 'Notices d’utilisation par profil utilisateur'
                    : 'Votre notice d’utilisation Élève'}
                </h2>
              </div>
              <p className="text-xs text-slate-600">
                {isStaffUser
                  ? 'Consultez votre notice ou basculez vers un autre rôle pour préparer un accompagnement ou exporter le guide au format Word.'
                  : 'Guide pas à pas pour activer votre compte, déposer vos documents et suivre vos candidatures.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={exportingGuideDocx}
                onClick={async () => {
                  setExportingGuideDocx(true);
                  try {
                    await downloadUserGuideDocx(effectiveGuideRole);
                    notify(`Notice « ${roleLabel(effectiveGuideRole)} » téléchargée (.docx).`, 'success');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Export Word impossible.', 'error');
                  } finally {
                    setExportingGuideDocx(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#192F59] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isStaffUser
                    ? `Télécharger (${roleLabel(effectiveGuideRole)} .docx)`
                    : 'Télécharger ma notice (Word .docx)'}
                </span>
              </button>

              {isStaffUser && (
                <button
                  type="button"
                  disabled={exportingGuideDocx}
                  onClick={async () => {
                    setExportingGuideDocx(true);
                    try {
                      await downloadAllUserGuidesDocx();
                      notify('Pack complet des 4 notices téléchargé (.docx).', 'success');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Export Word impossible.', 'error');
                    } finally {
                      setExportingGuideDocx(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#27874B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1F723E] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Télécharger les 4 notices (.docx)</span>
                </button>
              )}
            </div>
          </div>

          {isStaffUser && (
            <div className="flex flex-wrap items-center gap-2">
              {ROLE_ORDER.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedGuideRole(r)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    effectiveGuideRole === r
                      ? 'bg-[#192F59] text-white border-[#192F59]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {roleLabel(r)}
                  {currentUser?.role === r ? ' (Votre rôle)' : ''}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
            <div className="border-b border-slate-100 pb-4 space-y-1.5">
              <span className="inline-block rounded bg-[#EEF3FA] px-2.5 py-0.5 text-xs font-semibold text-[#192F59]">
                Profil : {roleLabel(activeGuide.role)}
              </span>
              <h3 className="text-lg font-bold text-[#192F59]">{activeGuide.titre}</h3>
              <p className="text-xs font-medium text-[#27874B]">{activeGuide.sousTitre}</p>
              <p className="text-sm text-slate-700 leading-relaxed pt-1">{activeGuide.resume}</p>
            </div>

            <div className="rounded-lg border border-[#192F59]/15 bg-[#EEF3FA]/60 p-4 space-y-1">
              <p className="text-xs font-semibold text-[#192F59]">Accès et première connexion</p>
              <p className="text-xs text-slate-700 leading-relaxed">{activeGuide.prerequisConnexion}</p>
            </div>

            <div className="space-y-4">
              {activeGuide.sections.map((section, sIdx) => (
                <div key={sIdx} className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[#192F59]">{section.titre}</h4>
                    {section.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{section.description}</p>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {section.etapes.map((etape, eIdx) => (
                      <div key={eIdx} className="rounded-lg bg-white border border-slate-200/80 p-3 text-xs leading-relaxed">
                        <p className="font-semibold text-[#27874B]">{etape.titre}</p>
                        <p className="text-slate-700 mt-1">{etape.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#27874B]/30 bg-[#EDF8F1] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#163822]">Points d’attention et bonnes pratiques</p>
              <ul className="space-y-1.5 text-xs text-[#1F5332]">
                {activeGuide.rappelsImportants.map((rappel, rIdx) => (
                  <li key={rIdx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#27874B] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{rappel}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <PdfViewerModal
        fiche={activeFiche}
        onClose={() => setActiveFiche(null)}
        onDownload={handleDownloadPdf}
        downloading={Boolean(activeFiche && downloadingId === activeFiche.id)}
      />
    </div>
  );
};
