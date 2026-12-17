import React, { useState } from 'react';
import { Download, FileText, Lock, Server, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { downloadTextFile } from '../utils/helpers';
import { downloadSecurityDocx } from '../utils/securityDocxExport';

export const ConfidentialiteScreen: React.FC = () => {
  const { currentUser, refreshState, notify } = useApp();
  const [exporting, setExporting] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);

  if (!currentUser) return null;

  const handleExportJSON = async () => {
    setExporting(true);
    try {
      const payload = await dataService.exportBackupJSON(currentUser.id);
      await refreshState();
      downloadTextFile(
        `mes_donnees_suivi_stages_lpo_jules_verne_${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8'
      );
      notify('Export JSON téléchargé.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de l’export JSON.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#192F59]">
          Confidentialité et protection des données
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Politique de traitement et de sécurisation des données scolaires du LPO Jules Verne.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2.5 text-[#192F59]">
          <Server className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-base font-semibold">Hébergement européen et sécurité Firebase</h2>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">
          L’application de suivi des stages du <strong>LPO Jules Verne</strong> repose sur Google Cloud / Firebase Firestore hébergé dans la région européenne <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">europe-west2</span> (chiffrement des données au repos et en transit via HTTPS).
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          L’accès est strictement authentifié via <strong>Firebase Authentication</strong> (connexion Google ou adresse e-mail/mot de passe avec vérification d’e-mail ou jeton d’invitation unique) et contrôlé côté serveur par des règles de sécurité Firestore (<span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">firestore.rules</span>) : chaque élève n’accède qu’à sa propre fiche, ses propres documents (limités à 700 Ko par fichier) et ses propres demandes de stage.
        </p>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-[#192F59]">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Minimisation des données collectées
          </h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-700">
          <li>
            <strong>Données traitées :</strong> identité scolaire, adresse email de connexion, classe, groupe, projet professionnel, documents de recherche de stage (CV, lettre de motivation, document réponse) et suivi des demandes d’entreprise.
          </li>
          <li>
            <strong>Données strictement exclues :</strong> aucune note scolaire, aucune absence, aucune donnée de santé, ni aucune convention de stage ou signature électronique.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-[#192F59]">
          <Lock className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Conservation et droits des personnes (RGPD)
          </h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-700">
          <li>
            <strong>Conservation et archivage :</strong> les dossiers des élèves ayant quitté l’établissement ou terminé leur cursus sont archivés de manière logique par l’équipe pédagogique et désactivés pour la connexion.
          </li>
          <li>
            <strong>Droits d’accès et de portabilité :</strong> chaque utilisateur peut exporter à tout moment ses données accessibles au format JSON via le bouton ci-dessous.
          </li>
          <li>
            <strong>Rectification et suppression :</strong> pour toute demande de rectification ou d’effacement définitif de données personnelles, veuillez contacter le coordinateur pédagogique ou l’administrateur de l’application au LPO Jules Verne.
          </li>
        </ul>
      </section>

      {/* Export des données */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Exercer votre droit à la portabilité
        </h2>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportJSON}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting ? 'Préparation de l’export…' : 'Exporter mes données (JSON)'}</span>
          </button>
        </div>
      </section>

      {/* Dossier de présentation sécurité (Front-end & Back-end) — Administrateur uniquement */}
      {currentUser.role === 'admin' && (
        <section className="rounded-xl border border-[#192F59]/20 bg-[#EEF3FA]/50 p-4 sm:p-6 space-y-3">
          <div className="flex items-center gap-2.5 text-[#192F59]">
            <FileText className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              Dossier de présentation sécurité (Front-end &amp; Back-end)
            </h2>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            Téléchargez le document Word complet présentant l’architecture technique et les mesures de sécurité de l’application côté Front-end (authentification, cloisonnement par rôle, validation, absence de secrets locaux) et côté Back-end (règles Firestore serveur, matrice des droits par collection, intégrité des données et conformité RGPD).
          </p>
          <div>
            <button
              type="button"
              disabled={exportingDocx}
              onClick={async () => {
                setExportingDocx(true);
                try {
                  await downloadSecurityDocx();
                  notify('Dossier de sécurité Word (.docx) téléchargé.', 'success');
                } catch (err) {
                  notify(
                    err instanceof Error ? err.message : 'Impossible de générer le document Word.',
                    'error'
                  );
                } finally {
                  setExportingDocx(false);
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#27874B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1F723E] disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>
                {exportingDocx
                  ? 'Génération du document Word…'
                  : 'Télécharger le dossier de sécurité (Word .docx)'}
              </span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
