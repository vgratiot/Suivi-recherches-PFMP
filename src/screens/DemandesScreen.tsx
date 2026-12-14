import React, { useMemo, useState } from 'react';
import { Building2, Clock, MapPin, Plus, Search, User, X } from 'lucide-react';
import { NextActionBanner } from '../components/NextActionBanner';
import { DemandeStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { DemandeStage, MoyenContact, StatutDemande } from '../types';
import {
  daysBetween,
  formatDateFR,
  getEffectiveStageDate,
  getNextStudentAction,
  isDemandeEnRetard10Jours,
} from '../utils/helpers';

const STATUTS: StatutDemande[] = [
  'À contacter',
  'Candidature envoyée',
  'Relance à faire',
  'Entretien',
  'Accord obtenu',
  'Refus',
  'Stage confirmé',
];

export const DemandesScreen: React.FC = () => {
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

  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState<'all' | StatutDemande>('all');
  const [classeFilter, setClasseFilter] = useState('all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  // Création / modification demande
  const [showModal, setShowModal] = useState(false);
  const [editingDemandeId, setEditingDemandeId] = useState<string | null>(null);
  const [eleveId, setEleveId] = useState(currentEleve?.id ?? accessibleEleves[0]?.id ?? '');
  const [entrepriseNom, setEntrepriseNom] = useState('');
  const [entrepriseCommune, setEntrepriseCommune] = useState('');
  const [entrepriseContact, setEntrepriseContact] = useState('');
  const [statut, setStatut] = useState<StatutDemande>('Candidature envoyée');
  const [dateEnvoi, setDateEnvoi] = useState(new Date().toISOString().slice(0, 10));
  const [dateRelance, setDateRelance] = useState('');
  const [dateEntretien, setDateEntretien] = useState('');
  const [moyen, setMoyen] = useState<MoyenContact>('Email');
  const [resultat, setResultat] = useState('');

  const isStaff = currentUser?.role !== 'eleve';

  const studentNextAction = useMemo(() => {
    if (isStaff || !currentEleve) return null;
    const cls = accessibleClasses.find((c) => c.id === currentEleve.classeId);
    const effectiveStage = getEffectiveStageDate(currentEleve, cls, state.groupes);
    return getNextStudentAction(accessibleDemandes, accessibleDocuments, effectiveStage);
  }, [isStaff, currentEleve, accessibleClasses, state.groupes, accessibleDemandes, accessibleDocuments]);

  const filteredDemandes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleDemandes.filter((dem) => {
      const el = accessibleEleves.find((e) => e.id === dem.eleveId);
      if (!el || el.statut !== 'actif') return false;
      if (statutFilter !== 'all' && dem.statut !== statutFilter) return false;
      if (classeFilter !== 'all' && el.classeId !== classeFilter) return false;
      if (onlyOverdue && !isDemandeEnRetard10Jours(dem)) return false;

      if (q) {
        const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
        const full = `${u?.prenom ?? ''} ${u?.nom ?? ''} ${dem.entrepriseNom} ${dem.entrepriseCommune} ${dem.entrepriseContact} ${dem.resultat}`.toLowerCase();
        if (!full.includes(q)) return false;
      }
      return true;
    });
  }, [
    accessibleDemandes,
    accessibleEleves,
    statutFilter,
    classeFilter,
    onlyOverdue,
    search,
    state.utilisateurs,
  ]);

  const handleOpenNew = () => {
    setEditingDemandeId(null);
    setEleveId(currentEleve?.id ?? accessibleEleves.find((e) => e.statut === 'actif')?.id ?? '');
    setEntrepriseNom('');
    setEntrepriseCommune('');
    setEntrepriseContact('');
    setStatut('Candidature envoyée');
    setMoyen('Email');
    setDateEnvoi(new Date().toISOString().slice(0, 10));
    setDateRelance('');
    setDateEntretien('');
    setResultat('');
    setShowModal(true);
  };

  const handleOpenEdit = (dem: DemandeStage) => {
    setEditingDemandeId(dem.id);
    setEleveId(dem.eleveId);
    setEntrepriseNom(dem.entrepriseNom);
    setEntrepriseCommune(dem.entrepriseCommune);
    setEntrepriseContact(dem.entrepriseContact ?? '');
    setStatut(dem.statut);
    setMoyen(dem.moyenUtilise ?? 'Email');
    setDateEnvoi(dem.dateEnvoi ?? '');
    setDateRelance(dem.dateRelance ?? '');
    setDateEntretien(dem.dateEntretien ?? '');
    setResultat(dem.resultat ?? '');
    setShowModal(true);
  };

  const handleSaveDemande = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!entrepriseNom.trim() || !entrepriseCommune.trim()) {
      notify('Veuillez saisir le nom de l’entreprise et la commune.', 'error');
      return;
    }
    try {
      if (editingDemandeId) {
        await dataService.updateDemande(
          editingDemandeId,
          {
            entrepriseNom: entrepriseNom.trim(),
            entrepriseCommune: entrepriseCommune.trim(),
            entrepriseContact: entrepriseContact.trim(),
            statut,
            dateEnvoi,
            dateRelance,
            dateEntretien,
            moyenUtilise: moyen,
            resultat,
          },
          currentUser.id
        );
        await refreshState();
        setShowModal(false);
        setEditingDemandeId(null);
        notify('Demande de stage mise à jour.', 'success');
      } else {
        await dataService.createDemande(
          {
            eleveId: currentEleve?.id ?? eleveId,
            entrepriseNom: entrepriseNom.trim(),
            entrepriseCommune: entrepriseCommune.trim(),
            entrepriseContact: entrepriseContact.trim(),
            statut,
            dateEnvoi: statut === 'À contacter' ? '' : dateEnvoi,
            dateRelance,
            dateEntretien: dateEntretien || undefined,
            moyenUtilise: moyen,
            resultat,
          },
          currentUser.id
        );
        await refreshState();
        setShowModal(false);
        notify('Demande de stage ajoutée.', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.', 'error');
    }
  };

  const handleUpdateStatut = async (demandeId: string, nextStatut: StatutDemande) => {
    if (!currentUser) return;
    try {
      await dataService.updateDemande(demandeId, { statut: nextStatut }, currentUser.id);
      await refreshState();
      notify('Statut mis à jour.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.', 'error');
    }
  };

  const handleDeleteDemande = async (demandeId: string) => {
    if (!currentUser) return;
    try {
      await dataService.deleteDemande(demandeId, currentUser.id);
      await refreshState();
      notify('Demande supprimée.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#192F59]">
            {isStaff ? 'Suivi des demandes de stage' : 'Mes demandes de stage'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {filteredDemandes.length} demande(s) affichée(s) · Alerte automatique après 10 jours sans réponse
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenNew}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white hover:bg-[#162A50] whitespace-nowrap shrink-0 w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nouvelle demande</span>
        </button>
      </div>

      {studentNextAction && (
        <NextActionBanner
          action={studentNextAction}
          onActionClick={(targetTab) => {
            if (targetTab === 'documents') {
              navigate('documents');
            } else if (accessibleDemandes.length === 0) {
              handleOpenNew();
            }
          }}
        />
      )}

      {/* Filtres */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher entreprise, commune, élève…"
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <select
          value={statutFilter}
          onChange={(e) => setStatutFilter(e.target.value as 'all' | StatutDemande)}
          aria-label="Filtrer par statut"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">Tous les statuts</option>
          {STATUTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {isStaff && (
          <select
            value={classeFilter}
            onChange={(e) => setClasseFilter(e.target.value)}
            aria-label="Filtrer par classe"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Toutes les classes</option>
            {accessibleClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        )}

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyOverdue}
            onChange={(e) => setOnlyOverdue(e.target.checked)}
          />
          <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Sans réponse &gt; 10 jours uniquement</span>
        </label>
      </div>

      {/* Liste / Tableau des demandes */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filteredDemandes.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            Aucune demande de stage ne correspond à vos filtres.
          </div>
        ) : (
          <>
            {/* Vue cartes mobile / petite tablette */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredDemandes.map((dem) => {
                const el = accessibleEleves.find((e) => e.id === dem.eleveId);
                const u = el ? state.utilisateurs.find((x) => x.id === el.utilisateurId) : undefined;
                const cls = el ? state.classes.find((c) => c.id === el.classeId) : undefined;
                const retard = isDemandeEnRetard10Jours(dem);
                const normNom = dem.entrepriseNom.trim().toLowerCase();
                const autresSollicitations = state.demandes.filter(
                  (other) =>
                    other.eleveId !== dem.eleveId &&
                    other.entrepriseNom.trim().toLowerCase() === normNom
                ).length;

                return (
                  <div key={dem.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900">{dem.entrepriseNom}</p>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-0.5">
                          {dem.entrepriseCommune && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {dem.entrepriseCommune}
                            </span>
                          )}
                          {dem.entrepriseContact && (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {dem.entrepriseContact}
                            </span>
                          )}
                        </div>
                      </div>
                      <DemandeStatusBadge statut={dem.statut} />
                    </div>

                    {isStaff && (
                      <div className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2">
                        <button
                          type="button"
                          onClick={() => el && navigate('fiche_eleve', el.id)}
                          className="font-medium text-[#192F59] hover:underline text-left"
                        >
                          {u?.nom} {u?.prenom}
                        </button>
                        <span className="text-slate-500">{cls?.nom}</span>
                      </div>
                    )}

                    {autresSollicitations > 0 && (
                      <div className="text-xs text-amber-700 font-medium flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Sollicitée par {autresSollicitations} autre(s) élève(s)</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 tabular-nums">
                      <div>
                        <span className="text-slate-400 block">Envoi</span>
                        <span>{formatDateFR(dem.dateEnvoi)} ({dem.moyenUtilise ?? '—'})</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Relance / Entretien</span>
                        <span>{formatDateFR(dem.dateRelance)}</span>
                        {dem.dateEntretien && (
                          <span className="block text-indigo-700 font-medium">
                            Entretien : {formatDateFR(dem.dateEntretien)}
                          </span>
                        )}
                      </div>
                    </div>

                    {retard && (
                      <p className="text-xs font-semibold text-red-700">
                        +{daysBetween(dem.dateEnvoi)} j sans réponse
                      </p>
                    )}

                    {dem.resultat && (
                      <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                        {dem.resultat}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <select
                        value={dem.statut}
                        disabled={!isStaff && dem.statut === 'Stage confirmé'}
                        onChange={(e) => handleUpdateStatut(dem.id, e.target.value as StatutDemande)}
                        aria-label="Statut de la demande"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs flex-1 min-w-[140px] disabled:bg-slate-100"
                      >
                        {STATUTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      {(isStaff || dem.statut !== 'Stage confirmé') && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(dem)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-[#192F59] hover:bg-slate-50"
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDemande(dem.id)}
                            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            Supprimer
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Vue tableau bureau */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    {isStaff && <th className="px-4 py-3">Élève</th>}
                    <th className="px-4 py-3">Entreprise, commune &amp; contact</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3">Envoi</th>
                    <th className="px-4 py-3">Relance / Entretien</th>
                    <th className="px-4 py-3">Résultat / Notes</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDemandes.map((dem) => {
                    const el = accessibleEleves.find((e) => e.id === dem.eleveId);
                    const u = el ? state.utilisateurs.find((x) => x.id === el.utilisateurId) : undefined;
                    const cls = el ? state.classes.find((c) => c.id === el.classeId) : undefined;
                    const retard = isDemandeEnRetard10Jours(dem);
                    const normNom = dem.entrepriseNom.trim().toLowerCase();
                    const autresSollicitations = state.demandes.filter(
                      (other) =>
                        other.eleveId !== dem.eleveId &&
                        other.entrepriseNom.trim().toLowerCase() === normNom
                    ).length;

                    return (
                      <tr key={dem.id} className="hover:bg-slate-50/70">
                        {isStaff && (
                          <td className="px-4 py-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => el && navigate('fiche_eleve', el.id)}
                              className="font-medium text-slate-900 hover:text-[#27874B] hover:underline text-left"
                            >
                              {u?.nom} {u?.prenom}
                            </button>
                            <div className="text-xs text-slate-500">{cls?.nom}</div>
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{dem.entrepriseNom}</div>
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                            {dem.entrepriseCommune && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" aria-hidden="true" />
                                {dem.entrepriseCommune}
                              </span>
                            )}
                            {dem.entrepriseContact && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3" aria-hidden="true" />
                                {dem.entrepriseContact}
                              </span>
                            )}
                          </div>
                          {autresSollicitations > 0 && (
                            <div className="mt-1 text-xs text-amber-700 font-medium flex items-center gap-1">
                              <Building2 className="h-3 w-3" aria-hidden="true" />
                              Sollicitée par {autresSollicitations} autre(s) élève(s)
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={dem.statut}
                            disabled={!isStaff && dem.statut === 'Stage confirmé'}
                            onChange={(e) => handleUpdateStatut(dem.id, e.target.value as StatutDemande)}
                            aria-label="Statut de la demande"
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs mb-1 block disabled:bg-slate-100"
                          >
                            {STATUTS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <DemandeStatusBadge statut={dem.statut} />
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          <div>{formatDateFR(dem.dateEnvoi)}</div>
                          <div className="text-slate-400">{dem.moyenUtilise ?? '—'}</div>
                          {retard && (
                            <div className="mt-1 font-semibold text-red-700">
                              +{daysBetween(dem.dateEnvoi)} j sans réponse
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          <div>Relance : {formatDateFR(dem.dateRelance)}</div>
                          {dem.dateEntretien && (
                            <div className="text-indigo-700 font-medium">
                              Entretien : {formatDateFR(dem.dateEntretien)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 max-w-xs">
                          {dem.resultat || '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {(isStaff || dem.statut !== 'Stage confirmé') && (
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(dem)}
                                className="text-xs font-medium text-[#192F59] hover:underline"
                              >
                                Modifier
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDemande(dem.id)}
                                className="text-xs font-medium text-red-600 hover:underline"
                              >
                                Supprimer
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modale nouvelle demande / modification */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
              <h2 className="text-lg font-semibold text-[#192F59]">
                {editingDemandeId ? 'Modifier la demande de stage' : 'Enregistrer une demande de stage'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingDemandeId(null);
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDemande} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {isStaff && (
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Élève</label>
                  <select
                    value={eleveId}
                    disabled={Boolean(editingDemandeId)}
                    onChange={(e) => setEleveId(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
                  >
                    {accessibleEleves
                      .filter((e) => e.statut === 'actif' || e.id === eleveId)
                      .map((el) => {
                        const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
                        const c = state.classes.find((cls) => cls.id === el.classeId);
                        return (
                          <option key={el.id} value={el.id}>
                            {u?.nom} {u?.prenom} ({c?.nom})
                          </option>
                        );
                      })}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom de l’entreprise *
                  </label>
                  <input
                    type="text"
                    required
                    value={entrepriseNom}
                    onChange={(e) => setEntrepriseNom(e.target.value)}
                    placeholder="Ex. Atelier Méca-Précision"
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Commune *
                  </label>
                  <input
                    type="text"
                    required
                    value={entrepriseCommune}
                    onChange={(e) => setEntrepriseCommune(e.target.value)}
                    placeholder="Ex. Compiègne"
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nom du contact ou service
                </label>
                <input
                  type="text"
                  value={entrepriseContact}
                  onChange={(e) => setEntrepriseContact(e.target.value)}
                  placeholder="Ex. Mme Marchand ou Bureau d’études / Service RH"
                  className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Statut</label>
                  <select
                    value={statut}
                    onChange={(e) => setStatut(e.target.value as StatutDemande)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {STATUTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Moyen utilisé</label>
                  <select
                    value={moyen}
                    onChange={(e) => setMoyen(e.target.value as MoyenContact)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Email">Email</option>
                    <option value="Téléphone">Téléphone</option>
                    <option value="Sur place">Sur place</option>
                    <option value="Courrier">Courrier</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date d’envoi</label>
                  <input
                    type="date"
                    value={dateEnvoi}
                    onChange={(e) => setDateEnvoi(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Relance prévue</label>
                  <input
                    type="date"
                    value={dateRelance}
                    onChange={(e) => setDateRelance(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date entretien</label>
                  <input
                    type="date"
                    value={dateEntretien}
                    onChange={(e) => setDateEntretien(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">Observations / Résultat</label>
                <textarea
                  rows={2}
                  value={resultat}
                  onChange={(e) => setResultat(e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingDemandeId(null);
                  }}
                  className="w-full sm:w-auto rounded-lg border border-slate-300 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto rounded-lg bg-[#192F59] px-4 py-2.5 sm:py-2 text-sm font-medium text-white hover:bg-[#162A50]"
                >
                  {editingDemandeId ? 'Enregistrer les modifications' : 'Enregistrer la demande'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
