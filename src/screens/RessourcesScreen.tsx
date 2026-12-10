import React, { useState } from 'react';
import { BookOpen, Check, Copy, Download, FileText, PhoneCall } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { downloadTextFile } from '../utils/helpers';

const MODELES_DOCUMENTS = [
  {
    id: 'mod-cv-mp3d',
    titre: 'Modèle de CV — Bac Pro MP3D (Dessinateur industriel & Prototypage 3D)',
    categorie: 'CV',
    resume: 'Structure adaptée aux bureaux d’études mécaniques : logiciels CAO (SolidWorks, AutoCAD), impression 3D, projets d’atelier.',
    contenu: `PRÉNOM NOM
Adresse · Téléphone · Email professionnel
Élève en Bac Pro Modélisation et Prototypage 3D (MP3D)

OBJECTIF
Recherche d’un stage de formation en milieu professionnel (PFMP) en bureau d’études ou atelier de prototypage.

COMPÉTENCES TECHNIQUES
- Modélisation 3D et mise en plan : SolidWorks, AutoCAD, CATIA (notions)
- Prototypage rapide : préparation de fichiers STL, impression 3D FDM/SLA, contrôle dimensionnel
- Lecture de plans industriels, cotation ISO, tolérances géométriques
- Travail en équipe et respect des consignes de sécurité en atelier

FORMATION
2025 – 2027 : Bac Pro MP3D — LPO Jules Verne
Travaux pratiques : conception d’un sous-ensemble mécanique, modélisation d’outillages de montage.

CENTRES D’INTÉRÊT
Mécanique, modélisation 3D, conception numérique.`,
  },
  {
    id: 'mod-cv-cap',
    titre: 'Modèle de CV — CAP MF (Métiers de l’industrie & fabrication)',
    categorie: 'CV',
    resume: 'Modèle clair valorisant les savoir-faire pratiques d’atelier, la lecture de plans et la ponctualité.',
    contenu: `PRÉNOM NOM
Téléphone · Email
Élève en 1re CAP MF — LPO Jules Verne

OBJECTIF
Stage en entreprise industrielle dans le cadre de la formation CAP.

SAVOIR-FAIRE PRATIQUES
- Lecture de plans simples et prise de cotes
- Préparation de pièces et assemblage en atelier
- Utilisation des équipements de contrôle et d’outillage dans le respect des règles de sécurité
- Rigueur, assiduité et esprit d’équipe

EXPÉRIENCES ET PROJETS SCOLAIRES
- Réalisation de pièces mécaniques et assemblages simples en atelier
- Stage d’observation de 3e en entreprise artisanale / industrielle`,
  },
  {
    id: 'mod-lm-spontanee',
    titre: 'Lettre de motivation — Candidature spontanée bureau d’études / atelier',
    categorie: 'Lettre de motivation',
    resume: 'Trame prête à adapter avec le nom de l’entreprise, les dates de stage et le projet professionnel.',
    contenu: `Prénom Nom
Adresse
Téléphone · Email

À l’attention de [Nom du contact / Service]
[Nom de l’entreprise]
[Commune / Adresse de l’entreprise]

Objet : Candidature pour un stage en entreprise (du [Date début] au [Date fin])

Madame, Monsieur,

Actuellement élève en [classe : CAP MF / Bac Pro MP3D] au LPO Jules Verne, je prépare un diplôme orienté vers le dessin industriel, la modélisation 3D et la fabrication. Dans le cadre de ma formation, je dois effectuer une période de formation en milieu professionnel de [durée] semaines du [date] au [date].

Votre entreprise, reconnue dans le secteur [activité de l’entreprise], correspond pleinement à mon projet professionnel. Au cours de ma formation, j’ai acquis des bases solides en lecture de plans, en conception assistée par ordinateur (SolidWorks / AutoCAD) ainsi qu’en suivi de fabrication.

Sérieux, motivé et désireux d’apprendre aux côtés de professionnels, je serais très heureux de pouvoir m’investir au sein de votre équipe et de contribuer à vos activités quotidiennes.

Je reste à votre disposition pour un entretien téléphonique ou une rencontre afin de vous présenter mon parcours et mes travaux.

Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.

Prénom Nom`,
  },
];

const CONSEILS_RELANCE = [
  {
    titre: 'Quand relancer une entreprise ?',
    texte: 'Relancez systématiquement 7 à 10 jours après l’envoi d’un email ou le dépôt d’un CV. Au-delà de 10 jours sans réponse, l’application signale automatiquement la demande à relancer.',
  },
  {
    titre: 'Trame d’appel téléphonique de relance',
    texte: '« Bonjour, je m’appelle [Prénom Nom], élève en Bac Pro MP3D au LPO Jules Verne. Je vous ai transmis ma candidature le [date] pour un stage du [date] au [date]. Avez-vous eu l’occasion de consulter mon CV ? Serait-il possible de convenir d’un bref échange avec le responsable ? »',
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
      'Imprimer 2 exemplaires de son CV et de la fiche de présentation des dates de stage.',
      'Se renseigner sur les réalisations et les machines/logiciels de l’entreprise.',
      'Préparer quelques impressions ou photos de pièces modélisées en cours (portfolio CAO).',
    ],
  },
  {
    titre: 'Pendant l’entretien : questions fréquentes',
    points: [
      'Pourquoi avez-vous choisi la filière CAP MF ou Bac Pro MP3D ?',
      'Quels logiciels de CAO/DAO avez-vous déjà utilisés au lycée ?',
      'Quelles tâches souhaitez-vous découvrir pendant ce stage ?',
      'Êtes-vous autonome pour vos trajets aux horaires de l’entreprise ?',
    ],
  },
];

export const RessourcesScreen: React.FC = () => {
  const { notify } = useApp();
  const [tab, setTab] = useState<'modeles' | 'conseils'>('modeles');
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#17365D]">Ressources d’aide</h1>
        <p className="mt-1 text-sm text-slate-600">
          Modèles de CV et lettres de motivation adaptés au dessin industriel, conseils de relance et fiches d’entretien.
        </p>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('modeles')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'modeles' ? 'bg-white text-[#17365D] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Modèles de CV &amp; Lettres
        </button>
        <button
          type="button"
          onClick={() => setTab('conseils')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'conseils' ? 'bg-white text-[#17365D] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Relances &amp; Entretien
        </button>
      </div>

      {/* Modèles CV / Lettres */}
      {tab === 'modeles' && (
        <div className="space-y-4">
          {MODELES_DOCUMENTS.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-[#2E75B6]">{m.categorie}</span>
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2E75B6] px-3 py-2 text-xs font-medium text-white hover:bg-[#25548C] flex-1 sm:flex-none"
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
              <PhoneCall className="h-4 w-4 text-[#17365D]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Conseils de relance et messages types</h2>
            </div>
            <div className="space-y-4">
              {CONSEILS_RELANCE.map((c, idx) => (
                <div key={idx} className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-[#17365D]">{c.titre}</h3>
                  <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">{c.texte}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <BookOpen className="h-4 w-4 text-[#17365D]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Fiches de préparation à l’entretien</h2>
            </div>
            <div className="space-y-4">
              {FICHES_ENTRETIEN.map((f, idx) => (
                <div key={idx} className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-[#17365D]">{f.titre}</h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                    {f.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <FileText className="h-3.5 w-3.5 text-[#2E75B6] shrink-0 mt-0.5" aria-hidden="true" />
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
    </div>
  );
};
