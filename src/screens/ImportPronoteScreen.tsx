import React, { useMemo, useState } from 'react';
import Papa from 'papaparse';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderUp,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SAMPLE_PRONOTE_CSV } from '../data/pronoteSample';
import { dataService, PronoteImportReport, PronoteImportRowInput } from '../services/dataService';
import { ImportMappingPronote } from '../types';
import { downloadTextFile, formatDateTimeFR } from '../utils/helpers';

function autoDetectColumn(headers: string[], candidates: string[]): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  for (const cand of candidates) {
    const found = headers.find((h) => norm(h) === norm(cand));
    if (found) return found;
  }
  for (const cand of candidates) {
    const found = headers.find((h) => norm(h).includes(norm(cand)));
    if (found) return found;
  }
  return '';
}

export const ImportPronoteScreen: React.FC = () => {
  const { state, refreshState, currentUser, notify } = useApp();

  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, string>>>([]);
  const [mapping, setMapping] = useState<ImportMappingPronote>(
    state.importMapping ?? {
      nom: 'Nom',
      prenom: 'Prénom',
      classe: 'Classe',
      groupe: 'Groupe',
      dateNaissance: 'Date de naissance',
      identifiantPronote: 'Identifiant',
      email: 'Email',
    }
  );
  const [report, setReport] = useState<PronoteImportReport | null>(null);
  const [importing, setImporting] = useState(false);

  const mappedPreviewRows = useMemo<PronoteImportRowInput[]>(() => {
    return rawRows.map((row) => ({
      nom: mapping.nom ? row[mapping.nom] ?? '' : '',
      prenom: mapping.prenom ? row[mapping.prenom] ?? '' : '',
      classe: mapping.classe ? row[mapping.classe] ?? '' : '',
      groupe: mapping.groupe ? row[mapping.groupe] ?? '' : '',
      dateNaissance: mapping.dateNaissance ? row[mapping.dateNaissance] ?? '' : '',
      identifiantPronote: mapping.identifiantPronote ? row[mapping.identifiantPronote] ?? '' : '',
      email: mapping.email ? row[mapping.email] ?? '' : '',
    }));
  }, [rawRows, mapping]);

  if (!currentUser) return null;

  const handleDownloadSample = () => {
    downloadTextFile('exemple_pronote_mp3d.csv', '\uFEFF' + SAMPLE_PRONOTE_CSV, 'text/csv;charset=utf-8');
    notify('Fichier CSV exemple Pronote téléchargé.', 'info');
  };

  const handleParseFile = (file: File) => {
    setFileName(file.name);
    setReport(null);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      delimiter: ';',
      encoding: 'UTF-8',
      skipEmptyLines: true,
      complete: (results) => {
        const fields = results.meta.fields ?? [];
        setHeaders(fields);
        setRawRows(results.data);

        const saved = state.importMapping;
        const nextMapping: ImportMappingPronote = {
          nom:
            (saved?.nom && fields.includes(saved.nom) ? saved.nom : '') ||
            autoDetectColumn(fields, ['nom', 'nom de famille']),
          prenom:
            (saved?.prenom && fields.includes(saved.prenom) ? saved.prenom : '') ||
            autoDetectColumn(fields, ['prenom', 'prénom']),
          classe:
            (saved?.classe && fields.includes(saved.classe) ? saved.classe : '') ||
            autoDetectColumn(fields, ['classe', 'division']),
          groupe:
            (saved?.groupe && fields.includes(saved.groupe) ? saved.groupe : '') ||
            autoDetectColumn(fields, ['groupe', 'grp']),
          dateNaissance:
            (saved?.dateNaissance && fields.includes(saved.dateNaissance) ? saved.dateNaissance : '') ||
            autoDetectColumn(fields, ['date de naissance', 'naissance', 'ne(e) le']),
          identifiantPronote:
            (saved?.identifiantPronote && fields.includes(saved.identifiantPronote) ? saved.identifiantPronote : '') ||
            autoDetectColumn(fields, ['identifiant', 'id pronote', 'ine']),
          email:
            (saved?.email && fields.includes(saved.email) ? saved.email : '') ||
            autoDetectColumn(fields, ['email', 'e-mail', 'courriel', 'mail']),
        };
        setMapping(nextMapping);
        notify(`${results.data.length} ligne(s) analysée(s) depuis ${file.name}.`, 'info');
      },
      error: (err) => {
        notify(`Erreur de lecture CSV : ${err.message}`, 'error');
      },
    });
  };

  const handleExecuteImport = async () => {
    if (mappedPreviewRows.length === 0) return;
    if (!mapping.nom || !mapping.prenom || !mapping.classe) {
      notify('Veuillez associer au minimum les colonnes Nom, Prénom et Classe.', 'error');
      return;
    }
    setImporting(true);
    try {
      await dataService.savePronoteMapping(mapping);
      const res = await dataService.importPronoteRows(mappedPreviewRows, currentUser.id);
      setReport(res);
      await refreshState();
      notify(
        `Import terminé : ${res.crees} créé(s), ${res.misAJour} mis à jour, ${res.erreurs.length} erreur(s).`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de l’import Pronote.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleUndoBatch = async (batchId: string) => {
    setImporting(true);
    try {
      await dataService.undoPronoteImport(batchId, currentUser.id);
      await refreshState();
      setReport(null);
      notify('Import Pronote annulé avec succès.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de l’annulation.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const activeSnapshots = state.importSnapshots ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#192F59]">Import CSV Pronote</h1>
          <p className="mt-1 text-sm text-slate-600">
            Importez les classes, groupes et élèves (séparateur point-virgule, encodage UTF-8) sans écraser les documents existants.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadSample}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#27874B] px-4 py-2 text-sm font-medium text-white hover:bg-[#1F723E] whitespace-nowrap shrink-0 w-full sm:w-auto"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Télécharger le CSV exemple</span>
        </button>
      </div>

      {/* Zone de dépôt */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-5 sm:p-8 text-center hover:border-[#27874B] hover:bg-[#EEF3FA]/40 cursor-pointer transition-colors">
          <FolderUp className="h-8 w-8 text-[#192F59] mb-2" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">
            {fileName ? `Fichier chargé : ${fileName}` : 'Sélectionner un fichier CSV exporté depuis Pronote'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Format attendu : CSV UTF-8, séparateur « ; », première ligne d’en-tête. Aucune note ni absence ne sera importée.
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleParseFile(f);
              e.target.value = '';
            }}
          />
        </label>
      </section>

      {/* Correspondance des colonnes et aperçu */}
      {headers.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Correspondance des colonnes (mémorisée pour les prochains imports)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rapprochement des doublons : par identifiant Pronote en priorité, sinon par nom + prénom + date de naissance. L’email Google pré-inscrit automatiquement l’élève.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(
              [
                { key: 'identifiantPronote', label: 'Identifiant Pronote' },
                { key: 'nom', label: 'Nom *' },
                { key: 'prenom', label: 'Prénom *' },
                { key: 'classe', label: 'Classe *' },
                { key: 'groupe', label: 'Groupe' },
                { key: 'dateNaissance', label: 'Date de naissance' },
                { key: 'email', label: 'Email Google (optionnel)' },
              ] as Array<{ key: keyof ImportMappingPronote; label: string }>
            ).map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {field.label}
                </label>
                <select
                  value={mapping[field.key] ?? ''}
                  onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">— Non associé —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Aperçu des 8 premières lignes */}
          <div>
            <h3 className="text-sm font-semibold text-slate-800 mb-2">
              Aperçu avant import ({mappedPreviewRows.length} ligne(s))
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Identifiant</th>
                    <th className="px-3 py-2">Nom</th>
                    <th className="px-3 py-2">Prénom</th>
                    <th className="px-3 py-2">Classe</th>
                    <th className="px-3 py-2">Groupe</th>
                    <th className="px-3 py-2">Naissance</th>
                    <th className="px-3 py-2">Email Google</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mappedPreviewRows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-mono">{r.identifiantPronote || '—'}</td>
                      <td className="px-3 py-2 font-medium">{r.nom || '—'}</td>
                      <td className="px-3 py-2">{r.prenom || '—'}</td>
                      <td className="px-3 py-2">{r.classe || '—'}</td>
                      <td className="px-3 py-2">{r.groupe || '—'}</td>
                      <td className="px-3 py-2 tabular-nums">{r.dateNaissance || '—'}</td>
                      <td className="px-3 py-2 font-mono">{r.email || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={importing}
              onClick={handleExecuteImport}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#162A50] w-full sm:w-auto disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>
                {importing ? 'Importation dans Firestore…' : `Lancer l’import (${mappedPreviewRows.length} lignes)`}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Rapport d'import */}
      {report && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Rapport d’import</h2>
            </div>
            <button
              type="button"
              disabled={importing}
              onClick={() => handleUndoBatch(report.batchId)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Annuler cet import</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xl font-bold text-emerald-800 tabular-nums">{report.crees}</p>
              <p className="text-xs text-emerald-700">Créé(s)</p>
            </div>
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3">
              <p className="text-xl font-bold text-sky-800 tabular-nums">{report.misAJour}</p>
              <p className="text-xs text-sky-700">Mis à jour</p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-xl font-bold text-amber-800 tabular-nums">{report.ignores}</p>
              <p className="text-xs text-amber-700">Ignoré(s)</p>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="text-xl font-bold text-red-800 tabular-nums">{report.erreurs.length}</p>
              <p className="text-xs text-red-700">Erreur(s)</p>
            </div>
          </div>

          {report.doublonsDetectes.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Doublons / Rapprochements signalés ({report.doublonsDetectes.length})
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-700 bg-slate-50 rounded-lg p-3 border border-slate-200">
                {report.doublonsDetectes.map((d, idx) => (
                  <li key={idx}>
                    Ligne {d.ligne} · <span className="font-semibold">{d.nomComplet}</span> ({d.identifiant}) : {d.raison}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.erreurs.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-red-700 mb-2 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Lignes en erreur
              </h3>
              <ul className="space-y-1 text-xs text-red-800 bg-red-50 rounded-lg p-3 border border-red-200">
                {report.erreurs.map((e, idx) => (
                  <li key={idx}>
                    Ligne {e.ligne} : {e.raison}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Historique des imports annulables */}
      {activeSnapshots.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Imports récents pouvant être annulés
          </h2>
          <ul className="divide-y divide-slate-100 text-xs">
            {activeSnapshots.map((s) => (
              <li key={s.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <span className="text-slate-700">
                  {formatDateTimeFR(s.date)} · {s.createdEleveIds.length} création(s),{' '}
                  {s.updatedElevesBefore.length} mise(s) à jour
                </span>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => handleUndoBatch(s.id)}
                  className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 w-fit disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Annuler</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
