import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, FileUp, MessageSquare, Search } from 'lucide-react';
import { NextActionBanner } from '../components/NextActionBanner';
import { DocumentStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { StatutDocument, TypeDocument } from '../types';
import {
  formatBytes,
  formatDateFR,
  getEffectiveStageDate,
  getNextStudentAction,
} from '../utils/helpers';

export const DocumentsScreen: React.FC = () => {
  const {
    state,
    refreshState,
    currentUser,
    currentEleve,
    accessibleClasses,
    accessibleEleves,
    accessibleDocuments,
    accessibleDemandes,
    navigate,
    notify,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'all' | StatutDocument>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TypeDocument>('all');
  const [classeFilter, setClasseFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Validation modal
  const [reviewDocId, setReviewDocId] = useState<string | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  const isStaff = currentUser?.role !== 'eleve';

  const studentNextAction = useMemo(() => {
    if (isStaff || !currentEleve) return null;
    const cls = accessibleClasses.find((c) => c.id === currentEleve.classeId);
    const effectiveStage = getEffectiveStageDate(currentEleve, cls, state.groupes);
    return getNextStudentAction(accessibleDemandes, accessibleDocuments, effectiveStage);
  }, [isStaff, currentEleve, accessibleClasses, state.groupes, accessibleDemandes, accessibleDocuments]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleDocuments.filter((doc) => {
      const el = accessibleEleves.find((e) => e.id === doc.eleveId);
      if (!el || el.statut !== 'actif') return false;
      if (statusFilter !== 'all' && doc.statut !== statusFilter) return false;
      if (typeFilter !== 'all' && doc.type !== typeFilter) return false;
      if (classeFilter !== 'all' && el.classeId !== classeFilter) return false;

      if (q) {
        const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
        const text = `${u?.prenom ?? ''} ${u?.nom ?? ''} ${doc.nomFichier} ${doc.type}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [accessibleDocuments, accessibleEleves, statusFilter, typeFilter, classeFilter, search, state.utilisateurs]);

  const handleDeposit = async (eleveId: string, type: TypeDocument, file: File) => {
    if (!currentUser) return;
    try {
      await dataService.depositDocument({ eleveId, type, file }, currentUser.id);
      await refreshState();
      notify(`${type} déposé (${file.name}).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du dépôt.', 'error');
    }
  };

  const handleDownload = async (fileKey?: string, fileName?: string) => {
    try {
      const ok = await dataService.triggerDownloadFichier(fileKey, fileName);
      if (!ok) {
        notify('Fichier introuvable sur le serveur.', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du téléchargement.', 'error');
    }
  };

  const submitReview = async (statut: 'Validé' | 'À corriger') => {
    if (!reviewDocId || !currentUser) return;
    if (statut === 'À corriger' && !reviewComment.trim()) {
      notify('Veuillez indiquer les corrections attendues dans le commentaire.', 'error');
      return;
    }
    try {
      await dataService.reviewDocument(
        { documentId: reviewDocId, statut, commentaire: reviewComment },
        currentUser.id
      );
      await refreshState();
      setReviewDocId(null);
      setReviewComment('');
      notify(statut === 'Validé' ? 'Document validé.' : 'Document renvoyé à corriger.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la validation.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#192F59]">
            {isStaff ? 'Validation et suivi des documents' : 'Mes documents de recherche de stage'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isStaff
              ? 'Consultez les CV, lettres de motivation et documents réponse déposés par les élèves.'
              : 'Déposez vos documents (700 Ko maximum), consultez vos versions et les retours de votre professeur.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('ressources')}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white hover:bg-[#162A50] whitespace-nowrap shrink-0 w-full sm:w-auto"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>Modèles de CV et lettres</span>
        </button>
      </div>

      {studentNextAction && (
        <NextActionBanner
          action={studentNextAction}
          onActionClick={(targetTab) => {
            if (targetTab === 'demandes') {
              navigate('demandes');
            }
          }}
        />
      )}

      {/* Vue spécifique Élève */}
      {!isStaff && currentEleve && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['CV', 'Lettre de motivation', 'Document réponse'] as TypeDocument[]).map((type) => {
            const doc = accessibleDocuments.find(
              (d) => d.eleveId === currentEleve.id && d.type === type
            );
            return (
              <div key={type} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{type}</h2>
                    <DocumentStatusBadge statut={doc?.statut ?? 'À produire'} />
                  </div>
                  <div className="mt-3 text-xs text-slate-600 space-y-1">
                    <p>Version : v{doc?.version ?? 0}</p>
                    <p className="truncate font-mono text-slate-800">
                      {doc?.nomFichier || 'Aucun fichier déposé'}
                    </p>
                    {doc?.dateDepot && (
                      <p>
                        Déposé le {formatDateFR(doc.dateDepot)} {doc.taille ? `(${formatBytes(doc.taille)})` : ''}
                      </p>
                    )}
                  </div>

                  {doc?.commentaire && (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-slate-800">
                      <p className="font-semibold text-amber-900 flex items-center gap-1.5 mb-1">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        Retour du professeur
                      </p>
                      <p>{doc.commentaire}</p>
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
                  {doc?.statut === 'Validé' ? (
                    <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-center">
                      Document validé par votre professeur
                    </p>
                  ) : (
                    <label className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#27874B] px-4 py-2 text-xs font-medium text-white hover:bg-[#1F723E] cursor-pointer">
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      <span>{doc && doc.version > 0 ? 'Déposer nouvelle version' : 'Déposer mon fichier'}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.odt,.png,.jpg,.jpeg"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleDeposit(currentEleve.id, type, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                  {doc?.nomFichier && (
                    <button
                      type="button"
                      onClick={() => handleDownload(doc.fileKey, doc.nomFichier)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Télécharger</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Vue Professeur / Coordinateur / Admin */}
      {isStaff && (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un élève ou fichier…"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <select
              value={classeFilter}
              onChange={(e) => setClasseFilter(e.target.value)}
              aria-label="Filtrer par classe"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">Toutes les classes</option>
              {accessibleClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | TypeDocument)}
              aria-label="Filtrer par type"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">Tous types de document</option>
              <option value="CV">CV</option>
              <option value="Lettre de motivation">Lettre de motivation</option>
              <option value="Document réponse">Document réponse</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | StatutDocument)}
              aria-label="Filtrer par statut"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">Tous statuts</option>
              <option value="Déposé">Déposé (à valider)</option>
              <option value="À corriger">À corriger</option>
              <option value="À produire">À produire</option>
              <option value="Validé">Validé</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {/* Cartes mobiles */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredDocs.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-600">Aucun document trouvé.</p>
              ) : (
                filteredDocs.map((doc) => {
                  const el = accessibleEleves.find((e) => e.id === doc.eleveId);
                  const u = el ? state.utilisateurs.find((x) => x.id === el.utilisateurId) : undefined;
                  const cls = el ? state.classes.find((c) => c.id === el.classeId) : undefined;
                  return (
                    <div key={doc.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => el && navigate('fiche_eleve', el.id)}
                            className="font-semibold text-sm text-slate-900 hover:underline text-left"
                          >
                            {u?.nom} {u?.prenom}
                          </button>
                          <p className="text-xs text-slate-500">
                            {cls?.nom ?? '—'} · {doc.type}
                          </p>
                        </div>
                        <DocumentStatusBadge statut={doc.statut} />
                      </div>
                      <div className="text-xs text-slate-600">
                        {doc.version > 0 ? (
                          <p className="font-mono truncate">
                            v{doc.version} · {doc.nomFichier} ({formatDateFR(doc.dateDepot)})
                          </p>
                        ) : (
                          <p className="text-slate-400">Aucun fichier déposé</p>
                        )}
                        {doc.commentaire && (
                          <p className="mt-1 text-amber-800 bg-amber-50 rounded p-2">{doc.commentaire}</p>
                        )}
                      </div>
                      {doc.version > 0 && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleDownload(doc.fileKey, doc.nomFichier)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Voir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewDocId(doc.id);
                              setReviewComment(doc.commentaire || '');
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#192F59] px-3 py-2 text-xs font-medium text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Évaluer</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Tableau ordinateur / tablette */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Élève</th>
                    <th className="px-4 py-3">Classe</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3">Version &amp; Fichier</th>
                    <th className="px-4 py-3">Date dépôt</th>
                    <th className="px-4 py-3">Commentaire</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocs.map((doc) => {
                    const el = accessibleEleves.find((e) => e.id === doc.eleveId);
                    const u = el ? state.utilisateurs.find((x) => x.id === el.utilisateurId) : undefined;
                    const cls = el ? state.classes.find((c) => c.id === el.classeId) : undefined;
                    return (
                      <tr key={doc.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => el && navigate('fiche_eleve', el.id)}
                            className="hover:text-[#27874B] hover:underline text-left"
                          >
                            {u?.nom} {u?.prenom}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {cls?.nom ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-800 whitespace-nowrap">{doc.type}</td>
                        <td className="px-4 py-3">
                          <DocumentStatusBadge statut={doc.statut} />
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {doc.version > 0 ? (
                            <span className="font-mono text-slate-700">
                              v{doc.version} · {doc.nomFichier}
                            </span>
                          ) : (
                            <span className="text-slate-400">Non déposé</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateFR(doc.dateDepot)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                          {doc.commentaire || '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          {doc.version > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDownload(doc.fileKey, doc.nomFichier)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Download className="h-3 w-3" />
                                <span>Voir</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewDocId(doc.id);
                                  setReviewComment(doc.commentaire || '');
                                }}
                                className="inline-flex items-center gap-1 rounded bg-[#EEF3FA] px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-[#192F59] hover:text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Évaluer</span>
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {reviewDocId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-[#192F59]">Validation du document</h2>
            <p className="mt-1 text-xs text-slate-600">
              Ajoutez un commentaire pédagogique (obligatoire en cas de renvoi à corriger).
            </p>
            <textarea
              rows={4}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Ex. CV clair, pensez à vérifier l’adresse de l’entreprise dans la lettre."
              className="mt-3 w-full rounded-lg border border-slate-300 p-3 text-sm"
            />
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewDocId(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => submitReview('À corriger')}
                className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-700"
              >
                Renvoyer à corriger
              </button>
              <button
                type="button"
                onClick={() => submitReview('Validé')}
                className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Valider
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
