import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  FileWarning,
  Save,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { FeuTricoloreBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import {
  daysBetween,
  daysUntilDate,
  daysUntilStage,
  formatDateFR,
  formatReferentLabel,
  getEffectiveStageDateInfo,
  getEligibleReferents,
  getFeuTricoloreEleve,
  isDemandeEnRetard10Jours,
  isEleveStageProche21Jours,
} from '../utils/helpers';

export const TableauDeBordScreen: React.FC = () => {
  const {
    state,
    currentUser,
    accessibleClasses,
    accessibleEleves,
    accessibleDocuments,
    accessibleDemandes,
    refreshState,
    navigate,
    notify,
  } = useApp();

  const [expandedClassId, setExpandedClassId] = useState<string | null>(
    accessibleClasses[0]?.id ?? null
  );
  const [editingClasseDateId, setEditingClasseDateId] = useState<string | null>(null);
  const [editingClasseDateVal, setEditingClasseDateVal] = useState('');
  const [savingDate, setSavingDate] = useState(false);

  const [editingClasseRefId, setEditingClasseRefId] = useState<string | null>(null);
  const [editingClasseRefVal, setEditingClasseRefVal] = useState('');
  const [applyClasseRefToEleves, setApplyClasseRefToEleves] = useState(true);

  const [editingGroupeRefId, setEditingGroupeRefId] = useState<string | null>(null);
  const [editingGroupeRefVal, setEditingGroupeRefVal] = useState('');
  const [applyGroupeRefToEleves, setApplyGroupeRefToEleves] = useState(true);
  const [savingRef, setSavingRef] = useState(false);

  const activeEleves = useMemo(
    () => accessibleEleves.filter((e) => e.statut === 'actif'),
    [accessibleEleves]
  );

  const metrics = useMemo(() => {
    let confirmes = 0;
    let enCours = 0;
    let aucuneDemande = 0;

    for (const el of activeEleves) {
      const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
      const feu = getFeuTricoloreEleve(dems);
      if (feu === 'vert') confirmes++;
      else if (feu === 'orange') enCours++;
      else aucuneDemande++;
    }

    const total = activeEleves.length;
    const tauxStage = total > 0 ? Math.round((confirmes / total) * 100) : 0;

    const docsAValider = accessibleDocuments.filter(
      (d) => d.statut === 'Déposé' && activeEleves.some((e) => e.id === d.eleveId)
    ).length;

    const docsACorriger = accessibleDocuments.filter(
      (d) => d.statut === 'À corriger' && activeEleves.some((e) => e.id === d.eleveId)
    ).length;

    const relancesEnRetard = accessibleDemandes.filter(
      (d) => activeEleves.some((e) => e.id === d.eleveId) && isDemandeEnRetard10Jours(d)
    );

    const alertesSansPiste21J = activeEleves.filter((el) => {
      const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
      if (dems.length > 0) return false;
      const cls = accessibleClasses.find((c) => c.id === el.classeId);
      return isEleveStageProche21Jours(el, cls, state.groupes);
    });

    return {
      total,
      confirmes,
      enCours,
      aucuneDemande,
      tauxStage,
      docsAValider,
      docsACorriger,
      relancesEnRetard,
      alertesSansPiste21J,
    };
  }, [activeEleves, accessibleDemandes, accessibleDocuments, accessibleClasses, state.groupes]);

  const canEditClassDate = Boolean(currentUser && currentUser.role !== 'eleve');
  const eligibleReferents = useMemo(
    () => getEligibleReferents(state.utilisateurs),
    [state.utilisateurs]
  );

  const handleSaveClassDate = async (classeId: string) => {
    if (!currentUser) return;
    setSavingDate(true);
    try {
      await dataService.updateClasse(classeId, { dateDebutStage: editingClasseDateVal }, currentUser.id);
      await refreshState();
      setEditingClasseDateId(null);
      notify('Date de début de stage de la classe mise à jour.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    } finally {
      setSavingDate(false);
    }
  };

  const handleSaveClassReferent = async (classeId: string, nextRefId: string, applyToEleves: boolean) => {
    if (!currentUser) return;
    setSavingRef(true);
    try {
      await dataService.updateClasse(
        classeId,
        { professeurReferentId: nextRefId, applyToEleves },
        currentUser.id
      );
      await refreshState();
      setEditingClasseRefId(null);
      notify(
        nextRefId
          ? applyToEleves
            ? 'Professeur référent de la classe et de ses élèves mis à jour.'
            : 'Professeur référent de la classe mis à jour.'
          : 'Professeur référent de la classe retiré.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    } finally {
      setSavingRef(false);
    }
  };

  const handleSaveGroupReferent = async (groupeId: string, nextRefId: string, applyToEleves: boolean) => {
    if (!currentUser) return;
    setSavingRef(true);
    try {
      await dataService.updateGroupe(
        groupeId,
        { professeurReferentId: nextRefId, applyToEleves },
        currentUser.id
      );
      await refreshState();
      setEditingGroupeRefId(null);
      notify(
        nextRefId
          ? applyToEleves
            ? 'Professeur référent du groupe et de ses élèves mis à jour.'
            : 'Professeur référent du groupe mis à jour.'
          : 'Le groupe hérite désormais du professeur référent de sa classe.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    } finally {
      setSavingRef(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* En-tête écran */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#192F59] text-balance">
            Tableau de bord de suivi des stages
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Vue synthétique par classe, feux tricolores et alertes prioritaires d’accompagnement.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('eleves')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#192F59] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#162A50] transition-colors whitespace-nowrap"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Consulter la liste des élèves</span>
          </button>
        </div>
      </div>

      {/* Indicateurs clés */}
      <section aria-label="Indicateurs principaux" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Stages confirmés</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {metrics.tauxStage}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {metrics.confirmes} / {metrics.total} élèves
            </span>
          </div>
          <p className="mt-2 text-xs text-emerald-700 font-medium">
            {metrics.enCours} élève(s) avec pistes en cours
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Élèves sans aucune demande</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-red-700 tabular-nums">
              {metrics.aucuneDemande}
            </span>
            <span className="text-xs text-slate-500">feu rouge</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 tabular-nums">
            Dont {metrics.alertesSansPiste21J.length} à moins de 21 j du stage
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Documents à vérifier</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#192F59] tabular-nums">
              {metrics.docsAValider}
            </span>
            <span className="text-xs text-slate-500">déposé(s)</span>
          </div>
          <p className="mt-2 text-xs text-amber-700 font-medium tabular-nums">
            {metrics.docsACorriger} document(s) en attente de correction
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Relances en retard (&gt; 10 j)</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-700 tabular-nums">
              {metrics.relancesEnRetard.length}
            </span>
            <span className="text-xs text-slate-500">demande(s) sans réponse</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('demandes')}
            className="mt-2 text-xs font-medium text-[#27874B] hover:underline"
          >
            Voir les relances à faire
          </button>
        </div>
      </section>

      {/* Vue par classe avec feux tricolores */}
      <section aria-labelledby="classes-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 id="classes-heading" className="text-lg font-semibold text-slate-900">
            Avancement par classe et feux tricolores
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
              Vert : Stage confirmé
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
              Orange : À relancer / Entretien / Stage trouvé, à valider
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
              Rouge : Aucune demande · À accompagner
            </span>
          </div>
        </div>

        {accessibleClasses.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Aucune classe rattachée à ce profil.
          </div>
        ) : (
          <div className="space-y-3">
            {accessibleClasses.map((cls) => {
              const elevesClasse = activeEleves.filter((e) => e.classeId === cls.id);
              const stats = { vert: 0, orange: 0, rouge: 0 };
              elevesClasse.forEach((el) => {
                const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
                stats[getFeuTricoloreEleve(dems)]++;
              });
              const total = elevesClasse.length || 1;
              const joursRestants = daysUntilStage(cls);
              const isExpanded = expandedClassId === cls.id;
              const isEditingThisClassDate = editingClasseDateId === cls.id;
              const isEditingThisClassRef = editingClasseRefId === cls.id;
              const clsRefUser = cls.professeurReferentId
                ? state.utilisateurs.find((u) => u.id === cls.professeurReferentId)
                : undefined;
              const groupesClasse = state.groupes.filter((g) => g.classeId === cls.id);

              return (
                <div key={cls.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                    <button
                      type="button"
                      onClick={() => setExpandedClassId(isExpanded ? null : cls.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="text-base font-semibold text-[#192F59]">{cls.nom}</h3>
                        <span className="text-xs text-slate-500">
                          {cls.niveau} · {cls.anneeScolaire} · Début de stage le {formatDateFR(cls.dateDebutStage)}
                          {joursRestants !== null && (
                            <span className={joursRestants <= 21 ? ' text-red-700 font-semibold' : ''}>
                              {' '}
                              (J{joursRestants >= 0 ? `-${joursRestants}` : `+${Math.abs(joursRestants)}`})
                            </span>
                          )}
                          {clsRefUser && (
                            <span>
                              {' '}
                              · Référent : {clsRefUser.prenom} {clsRefUser.nom}
                            </span>
                          )}
                        </span>
                      </div>
                      {/* Barre tricolore */}
                      <div className="mt-3 w-full md:w-80 h-2 rounded-full bg-slate-100 overflow-hidden flex">
                        <div
                          className="bg-emerald-600 h-full"
                          style={{ width: `${(stats.vert / total) * 100}%` }}
                          title={`Stage confirmé : ${stats.vert}`}
                        />
                        <div
                          className="bg-amber-500 h-full"
                          style={{ width: `${(stats.orange / total) * 100}%` }}
                          title={`Candidatures en cours : ${stats.orange}`}
                        />
                        <div
                          className="bg-red-600 h-full"
                          style={{ width: `${(stats.rouge / total) * 100}%` }}
                          title={`Aucune demande : ${stats.rouge}`}
                        />
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                        <span className="font-semibold text-emerald-700">{stats.vert} confirmé(s)</span>
                        <span className="text-slate-300 hidden sm:inline">|</span>
                        <span className="font-semibold text-amber-700">{stats.orange} en cours</span>
                        <span className="text-slate-300 hidden sm:inline">|</span>
                        <span className="font-semibold text-red-700">{stats.rouge} sans piste</span>
                      </div>
                      {canEditClassDate && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClasseRefId(isEditingThisClassRef ? null : cls.id);
                              setEditingClasseRefVal(cls.professeurReferentId ?? '');
                              setApplyClasseRefToEleves(true);
                              setEditingClasseDateId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap"
                            title="Modifier le professeur référent de la classe"
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Référent</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClasseDateId(isEditingThisClassDate ? null : cls.id);
                              setEditingClasseDateVal(cls.dateDebutStage ?? '');
                              setEditingClasseRefId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap"
                            title="Modifier la date de début de stage de la classe"
                          >
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Date stage</span>
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedClassId(isExpanded ? null : cls.id)}
                        className="p-1 rounded-md text-slate-500 hover:bg-slate-100"
                        aria-label={isExpanded ? `Réduire ${cls.nom}` : `Développer ${cls.nom}`}
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                  {isEditingThisClassRef && (
                    <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="text-xs font-medium text-slate-700" htmlFor={`dash-cls-ref-${cls.id}`}>
                          Professeur référent ({cls.nom}) :
                        </label>
                        <select
                          id={`dash-cls-ref-${cls.id}`}
                          value={editingClasseRefVal}
                          onChange={(e) => setEditingClasseRefVal(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="">Aucun référent par défaut</option>
                          {eligibleReferents.map((p) => (
                            <option key={p.id} value={p.id}>
                              {formatReferentLabel(p)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={savingRef}
                          onClick={() =>
                            handleSaveClassReferent(cls.id, editingClasseRefVal, applyClasseRefToEleves)
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[#192F59] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Enregistrer</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingRef}
                          onClick={() => setEditingClasseRefId(null)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Annuler</span>
                        </button>
                      </div>
                      {elevesClasse.length > 0 && (
                        <label className="flex items-center gap-2 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={applyClasseRefToEleves}
                            onChange={(e) => setApplyClasseRefToEleves(e.target.checked)}
                          />
                          <span>Appliquer aussi ce référent aux {elevesClasse.length} élève(s) de la classe</span>
                        </label>
                      )}
                    </div>
                  )}
                  {isEditingThisClassDate && (
                    <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-2">
                      <label className="text-xs font-medium text-slate-700" htmlFor={`dash-cls-date-${cls.id}`}>
                        Début de stage ({cls.nom}) :
                      </label>
                      <input
                        id={`dash-cls-date-${cls.id}`}
                        type="date"
                        value={editingClasseDateVal}
                        onChange={(e) => setEditingClasseDateVal(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={savingDate}
                        onClick={() => handleSaveClassDate(cls.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#192F59] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Enregistrer</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingDate}
                        onClick={() => setEditingClasseDateId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Annuler</span>
                      </button>
                    </div>
                  )}

                  {isExpanded && (
                    <div className="border-t border-slate-200">
                      {groupesClasse.length > 0 && (
                        <div className="bg-slate-50/70 border-b border-slate-200 px-5 py-3 space-y-2">
                          <p className="text-xs font-semibold text-slate-700">
                            Groupes pédagogiques ({groupesClasse.length})
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {groupesClasse.map((grp) => {
                              const grpRefUser = grp.professeurReferentId
                                ? state.utilisateurs.find((u) => u.id === grp.professeurReferentId)
                                : undefined;
                              const isEditingThisGrpRef = editingGroupeRefId === grp.id;
                              const grpElevesCount = elevesClasse.filter((e) => e.groupeIds.includes(grp.id)).length;
                              return (
                                <div
                                  key={grp.id}
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs flex flex-wrap items-center gap-2"
                                >
                                  <span className="font-semibold text-[#192F59]">{grp.nom}</span>
                                  <span className="text-slate-500">
                                    Référent :{' '}
                                    {grpRefUser ? (
                                      <span className="font-medium text-slate-800">
                                        {grpRefUser.prenom} {grpRefUser.nom}
                                      </span>
                                    ) : clsRefUser ? (
                                      <span>{clsRefUser.prenom} {clsRefUser.nom} (classe)</span>
                                    ) : (
                                      <span>Non défini</span>
                                    )}
                                  </span>
                                  {canEditClassDate && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingGroupeRefId(isEditingThisGrpRef ? null : grp.id);
                                        setEditingGroupeRefVal(grp.professeurReferentId ?? '');
                                        setApplyGroupeRefToEleves(true);
                                      }}
                                      className="text-[#27874B] font-medium hover:underline"
                                    >
                                      {isEditingThisGrpRef ? 'Fermer' : 'Modifier référent'}
                                    </button>
                                  )}
                                  {isEditingThisGrpRef && (
                                    <div className="w-full pt-2 mt-1 border-t border-slate-100 space-y-1.5">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <select
                                          value={editingGroupeRefVal}
                                          onChange={(e) => setEditingGroupeRefVal(e.target.value)}
                                          aria-label={`Professeur référent pour ${grp.nom}`}
                                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                                        >
                                          <option value="">Hériter de la classe</option>
                                          {eligibleReferents.map((p) => (
                                            <option key={p.id} value={p.id}>
                                              {formatReferentLabel(p)}
                                            </option>
                                          ))}
                                        </select>
                                        <button
                                          type="button"
                                          disabled={savingRef}
                                          onClick={() =>
                                            handleSaveGroupReferent(
                                              grp.id,
                                              editingGroupeRefVal,
                                              applyGroupeRefToEleves
                                            )
                                          }
                                          className="inline-flex items-center gap-1 rounded-md bg-[#192F59] px-2 py-1 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                                        >
                                          <Save className="h-3 w-3" aria-hidden="true" />
                                          <span>OK</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={savingRef}
                                          onClick={() => setEditingGroupeRefId(null)}
                                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                        >
                                          Annuler
                                        </button>
                                      </div>
                                      {grpElevesCount > 0 && (
                                        <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                                          <input
                                            type="checkbox"
                                            checked={applyGroupeRefToEleves}
                                            onChange={(e) => setApplyGroupeRefToEleves(e.target.checked)}
                                          />
                                          <span>Appliquer aux {grpElevesCount} élève(s) du groupe</span>
                                        </label>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {/* Cartes mobiles */}
                      <div className="md:hidden divide-y divide-slate-100">
                        {elevesClasse.map((el) => {
                          const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
                          const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
                          const feu = getFeuTricoloreEleve(dems);
                          const cv = accessibleDocuments.find((d) => d.eleveId === el.id && d.type === 'CV');
                          const lm = accessibleDocuments.find(
                            (d) => d.eleveId === el.id && d.type === 'Lettre de motivation'
                          );
                          return (
                            <div key={el.id} className="p-4 flex items-center justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-medium text-sm text-slate-900">
                                    {u?.nom} {u?.prenom}
                                  </span>
                                  <FeuTricoloreBadge feu={feu} demandes={dems} />
                                </div>
                                <p className="text-xs text-slate-600 tabular-nums">
                                  {dems.length} demande(s) · CV : {cv?.statut ?? 'À produire'} · Lettre :{' '}
                                  {lm?.statut ?? 'À produire'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => navigate('fiche_eleve', el.id)}
                                className="rounded-md bg-[#EEF3FA] px-3 py-2 text-xs font-medium text-[#192F59] shrink-0 whitespace-nowrap"
                              >
                                Fiche
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* Tableau ordinateur */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                            <tr>
                              <th className="px-4 py-2.5">Élève</th>
                              <th className="px-4 py-2.5">Statut &amp; action à mener</th>
                              <th className="px-4 py-2.5 text-right">Demandes</th>
                              <th className="px-4 py-2.5">CV</th>
                              <th className="px-4 py-2.5">Lettre</th>
                              <th className="px-4 py-2.5 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {elevesClasse.map((el) => {
                              const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
                              const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
                              const feu = getFeuTricoloreEleve(dems);
                              const cv = accessibleDocuments.find((d) => d.eleveId === el.id && d.type === 'CV');
                              const lm = accessibleDocuments.find(
                                (d) => d.eleveId === el.id && d.type === 'Lettre de motivation'
                              );
                              return (
                                <tr key={el.id} className="hover:bg-slate-50/70">
                                  <td className="px-4 py-2.5 font-medium text-slate-900">
                                    {u?.nom} {u?.prenom}
                                  </td>
                                  <td className="px-4 py-2.5">
                                    <FeuTricoloreBadge feu={feu} demandes={dems} />
                                  </td>
                                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                                    {dems.length}
                                  </td>
                                  <td className="px-4 py-2.5 text-xs text-slate-700">
                                    {cv?.statut ?? 'À produire'}
                                  </td>
                                  <td className="px-4 py-2.5 text-xs text-slate-700">
                                    {lm?.statut ?? 'À produire'}
                                  </td>
                                  <td className="px-4 py-2.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() => navigate('fiche_eleve', el.id)}
                                      className="text-xs font-medium text-[#27874B] hover:underline whitespace-nowrap"
                                    >
                                      Ouvrir la fiche
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Alertes automatiques */}
      <section aria-labelledby="alertes-heading" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Alerte élèves sans demande à moins de 21 jours */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
              <h2 id="alertes-heading" className="text-base font-semibold text-slate-900">
                Élèves sans piste à moins de 21 jours du stage
              </h2>
            </div>
            <span className="text-xs font-semibold text-red-700 tabular-nums">
              {metrics.alertesSansPiste21J.length} alerte(s)
            </span>
          </div>

          {metrics.alertesSansPiste21J.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              Aucun élève sans demande dont le stage débute sous 21 jours.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {metrics.alertesSansPiste21J.map((el) => {
                const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
                const cls = state.classes.find((c) => c.id === el.classeId);
                const stageInfo = getEffectiveStageDateInfo(el, cls, state.groupes);
                const jLeft = daysUntilDate(stageInfo.date);
                return (
                  <li key={el.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {u?.prenom} {u?.nom}
                      </p>
                      <p className="text-xs text-slate-500">
                        {cls?.nom}
                        {stageInfo.source === 'groupe' ? ` (${stageInfo.groupeNom})` : ''}
                        {stageInfo.source === 'eleve' ? ' (date élève)' : ''} · Départ stage le{' '}
                        {formatDateFR(stageInfo.date)}
                        {jLeft !== null
                          ? jLeft >= 0
                            ? ` (dans ${jLeft} jour(s))`
                            : ` (il y a ${Math.abs(jLeft)} jour(s))`
                          : ''}{' '}
                        · 0 demande enregistrée
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('fiche_eleve', el.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <span>Accompagner</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Alerte demandes sans réponse > 10 jours */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Demandes sans réponse depuis plus de 10 jours
              </h2>
            </div>
            <span className="text-xs font-semibold text-amber-700 tabular-nums">
              {metrics.relancesEnRetard.length} relance(s)
            </span>
          </div>

          {metrics.relancesEnRetard.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              Toutes les candidatures envoyées ont reçu un retour ou datent de moins de 10 jours.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {metrics.relancesEnRetard.map((dem) => {
                const el = activeEleves.find((e) => e.id === dem.eleveId);
                const u = el ? state.utilisateurs.find((x) => x.id === el.utilisateurId) : undefined;
                const age = daysBetween(dem.dateEnvoi);
                return (
                  <li key={dem.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {u?.prenom} {u?.nom} → {dem.entrepriseNom}{dem.entrepriseCommune ? ` (${dem.entrepriseCommune})` : ''}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Envoyée le {formatDateFR(dem.dateEnvoi)} ({age} jours sans réponse)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => el && navigate('fiche_eleve', el.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <span>Relancer</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Documents déposés en attente de validation */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileWarning className="h-4 w-4 text-[#27874B]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Documents déposés en attente de validation
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('documents')}
            className="text-xs font-medium text-[#27874B] hover:underline text-left"
          >
            Ouvrir le module Documents
          </button>
        </div>

        <div className="mt-3">
          {(() => {
            const pendingDocs = accessibleDocuments.filter(
              (d) => d.statut === 'Déposé' && activeEleves.some((e) => e.id === d.eleveId)
            );
            if (pendingDocs.length === 0) {
              return (
                <p className="text-sm text-slate-500 py-2">
                  Aucun document déposé en attente de relecture.
                </p>
              );
            }
            return (
              <>
                <div className="md:hidden divide-y divide-slate-100">
                  {pendingDocs.slice(0, 8).map((doc) => {
                    const el = activeEleves.find((e) => e.id === doc.eleveId);
                    const u = el ? state.utilisateurs.find((x) => x.id === el.utilisateurId) : undefined;
                    return (
                      <div key={doc.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {u?.prenom} {u?.nom}
                          </p>
                          <p className="text-xs text-slate-600 truncate">
                            {doc.type} (v{doc.version}) · {formatDateFR(doc.dateDepot)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => el && navigate('fiche_eleve', el.id)}
                          className="rounded-md bg-[#EEF3FA] px-3 py-1.5 text-xs font-medium text-[#192F59] shrink-0"
                        >
                          Examiner
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="py-2 pr-4">Élève</th>
                        <th className="py-2 pr-4">Document</th>
                        <th className="py-2 pr-4">Fichier</th>
                        <th className="py-2 pr-4">Date dépôt</th>
                        <th className="py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pendingDocs.slice(0, 8).map((doc) => {
                        const el = activeEleves.find((e) => e.id === doc.eleveId);
                        const u = el ? state.utilisateurs.find((x) => x.id === el.utilisateurId) : undefined;
                        return (
                          <tr key={doc.id}>
                            <td className="py-2.5 pr-4 font-medium text-slate-900">
                              {u?.prenom} {u?.nom}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-700">
                              {doc.type} (v{doc.version})
                            </td>
                            <td className="py-2.5 pr-4 text-xs font-mono text-slate-600">
                              {doc.nomFichier}
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-slate-600 tabular-nums">
                              {formatDateFR(doc.dateDepot)}
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => el && navigate('fiche_eleve', el.id)}
                                className="text-xs font-medium text-[#27874B] hover:underline"
                              >
                                Examiner
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      </section>
    </div>
  );
};
