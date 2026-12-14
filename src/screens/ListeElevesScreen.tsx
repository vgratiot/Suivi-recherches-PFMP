import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Link2, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDeleteConfig, ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { InviteLinkModal, InviteTarget } from '../components/InviteLinkModal';
import { DocumentStatusBadge, FeuTricoloreBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { FeuTricolore } from '../types';
import {
  buildElevesExportRows,
  exportElevesCSV,
  exportElevesPDF,
  formatDateFR,
  formatReferentLabel,
  getEffectiveReferentInfo,
  getEffectiveStageDateInfo,
  getEligibleReferents,
  getFeuTricoloreEleve,
} from '../utils/helpers';

export const ListeElevesScreen: React.FC = () => {
  const {
    state,
    refreshState,
    currentUser,
    accessibleClasses,
    accessibleEleves,
    accessibleDocuments,
    accessibleDemandes,
    navigate,
    notify,
  } = useApp();

  const [search, setSearch] = useState('');
  const [classeFilter, setClasseFilter] = useState('all');
  const [groupeFilter, setGroupeFilter] = useState('all');
  const [feuFilter, setFeuFilter] = useState<'all' | FeuTricolore>('all');
  const [dossierFilter, setDossierFilter] = useState<'actif' | 'archive' | 'all'>('actif');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Formulaire ajout manuel d'un élève
  const [newNom, setNewNom] = useState('');
  const [newPrenom, setNewPrenom] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPronote, setNewPronote] = useState('');
  const [newDob, setNewDob] = useState('2009-05-15');
  const [newClasseId, setNewClasseId] = useState(accessibleClasses[0]?.id ?? '');
  const [newGroupeId, setNewGroupeId] = useState('');
  const [newDateDebutStage, setNewDateDebutStage] = useState('');
  const [newProjet, setNewProjet] = useState('');
  const [newReferentId, setNewReferentId] = useState('');
  const [creating, setCreating] = useState(false);
  const [openInviteAfterCreate, setOpenInviteAfterCreate] = useState(true);
  const [inviteTarget, setInviteTarget] = useState<InviteTarget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteConfig | null>(null);

  const isAdmin = currentUser?.role === 'admin';
  const archivedCount = useMemo(
    () => accessibleEleves.filter((e) => e.statut === 'archive').length,
    [accessibleEleves]
  );

  const professeurs = useMemo(
    () => getEligibleReferents(state.utilisateurs),
    [state.utilisateurs]
  );

  const groupesForClasseFilter = useMemo(() => {
    if (classeFilter === 'all') {
      const classIds = new Set(accessibleClasses.map((c) => c.id));
      return state.groupes.filter((g) => classIds.has(g.classeId));
    }
    return state.groupes.filter((g) => g.classeId === classeFilter);
  }, [classeFilter, accessibleClasses, state.groupes]);

  const filteredEleves = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleEleves.filter((el) => {
      if (dossierFilter !== 'all' && el.statut !== dossierFilter) return false;
      if (classeFilter !== 'all' && el.classeId !== classeFilter) return false;
      if (groupeFilter !== 'all' && !el.groupeIds.includes(groupeFilter)) return false;

      const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
      const feu = getFeuTricoloreEleve(dems);
      if (feuFilter !== 'all' && feu !== feuFilter) return false;

      if (q) {
        const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
        const full = `${u?.prenom ?? ''} ${u?.nom ?? ''} ${el.identifiantPronote} ${el.projetProfessionnel}`.toLowerCase();
        if (!full.includes(q)) return false;
      }

      return true;
    });
  }, [
    accessibleEleves,
    dossierFilter,
    classeFilter,
    groupeFilter,
    feuFilter,
    search,
    accessibleDemandes,
    state.utilisateurs,
  ]);

  const handleExportCSV = async () => {
    const rows = buildElevesExportRows(
      filteredEleves,
      state.utilisateurs,
      state.classes,
      state.groupes,
      accessibleDocuments,
      accessibleDemandes
    );
    exportElevesCSV(rows);
    if (currentUser) {
      await dataService.logAction(currentUser.id, 'EXPORT_DONNEES', `Export CSV de ${rows.length} élève(s).`);
      await refreshState();
    }
    notify(`Export CSV téléchargé (${rows.length} élève(s)).`, 'success');
  };

  const handleExportPDF = async () => {
    const rows = buildElevesExportRows(
      filteredEleves,
      state.utilisateurs,
      state.classes,
      state.groupes,
      accessibleDocuments,
      accessibleDemandes
    );
    exportElevesPDF(rows);
    if (currentUser) {
      await dataService.logAction(currentUser.id, 'EXPORT_DONNEES', `Export PDF de ${rows.length} élève(s).`);
      await refreshState();
    }
    notify(`Export PDF généré (${rows.length} élève(s)).`, 'success');
  };

  const handleCreateEleve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newNom.trim() || !newPrenom.trim() || !newClasseId) {
      notify('Veuillez renseigner le nom, le prénom et la classe.', 'error');
      return;
    }
    setCreating(true);
    const trimmedEmail = newEmail.trim().toLowerCase();
    const trimmedNom = newNom.trim();
    const trimmedPrenom = newPrenom.trim();
    try {
      const created = await dataService.createEleve(
        {
          nom: trimmedNom,
          prenom: trimmedPrenom,
          email: trimmedEmail || undefined,
          classeId: newClasseId,
          groupeIds: newGroupeId ? [newGroupeId] : [],
          identifiantPronote: newPronote,
          dateNaissance: newDob,
          dateDebutStage: newDateDebutStage || undefined,
          projetProfessionnel: newProjet || 'Dessinateur industriel',
          professeurReferentId: newReferentId,
        },
        currentUser.id
      );
      await refreshState();
      setShowCreateModal(false);
      setNewNom('');
      setNewPrenom('');
      setNewEmail('');
      setNewPronote('');
      setNewDateDebutStage('');
      setNewProjet('');
      notify('Élève créé avec succès.', 'success');
      if (trimmedEmail && openInviteAfterCreate) {
        setInviteTarget({
          email: trimmedEmail,
          role: 'eleve',
          nom: trimmedNom,
          prenom: trimmedPrenom,
          eleveId: created.id,
        });
      } else {
        navigate('fiche_eleve', created.id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la création.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#192F59]">Liste des élèves</h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {filteredEleves.length} élève(s) affiché(s) sur {accessibleEleves.length}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap flex-1 sm:flex-none"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap flex-1 sm:flex-none"
          >
            <Download className="h-4 w-4 text-[#192F59]" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
          {isAdmin && archivedCount > 0 && (
            <button
              type="button"
              onClick={() =>
                setConfirmDelete({
                  title: 'Supprimer les élèves archivés',
                  description:
                    'Cette action supprimera définitivement tous les dossiers élèves marqués comme archivés ainsi que leurs documents, fichiers joints et demandes de stage.',
                  details: [`Dossiers archivés concernés : ${archivedCount}`],
                  confirmLabel: `Supprimer les ${archivedCount} archive(s)`,
                  onConfirm: async () => {
                    try {
                      const count = await dataService.deleteArchivedEleves(currentUser!.id);
                      await refreshState();
                      notify(`${count} dossier(s) archivé(s) supprimé(s) définitivement.`, 'info');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
                    }
                  },
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap flex-1 sm:flex-none"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Purger archives ({archivedCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setNewClasseId(accessibleClasses[0]?.id ?? '');
              setShowCreateModal(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white hover:bg-[#162A50] whitespace-nowrap w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nouvel élève</span>
          </button>
        </div>
      </div>

      {/* Barre de recherche et filtres */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, ID Pronote, projet…"
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#27874B] focus:outline-none"
          />
        </div>

        <select
          value={classeFilter}
          onChange={(e) => {
            setClasseFilter(e.target.value);
            setGroupeFilter('all');
          }}
          aria-label="Filtrer par classe"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#27874B] focus:outline-none"
        >
          <option value="all">Toutes les classes</option>
          {accessibleClasses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>

        <select
          value={groupeFilter}
          onChange={(e) => setGroupeFilter(e.target.value)}
          aria-label="Filtrer par groupe"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#27874B] focus:outline-none"
        >
          <option value="all">Tous les groupes</option>
          {groupesForClasseFilter.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nom}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={feuFilter}
            onChange={(e) => setFeuFilter(e.target.value as 'all' | FeuTricolore)}
            aria-label="Filtrer par statut de recherche"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#27874B] focus:outline-none"
          >
            <option value="all">Tous statuts</option>
            <option value="vert">Vert : Stage confirmé</option>
            <option value="orange">Orange : En cours / À relancer / À valider</option>
            <option value="rouge">Rouge : Aucune demande</option>
          </select>
          <select
            value={dossierFilter}
            onChange={(e) => setDossierFilter(e.target.value as 'actif' | 'archive' | 'all')}
            aria-label="Statut du dossier"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-[#27874B] focus:outline-none"
          >
            <option value="actif">Actifs</option>
            <option value="archive">Archivés</option>
            <option value="all">Tous</option>
          </select>
        </div>
      </div>

      {/* Liste des élèves : cartes sur mobile, tableau sur tablette/ordinateur */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filteredEleves.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600">Aucun élève ne correspond aux critères sélectionnés.</p>
          </div>
        ) : (
          <>
            {/* Vue cartes mobile */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredEleves.map((el) => {
                const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
                const cls = state.classes.find((c) => c.id === el.classeId);
                const grps = state.groupes.filter((g) => el.groupeIds.includes(g.id));
                const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
                const feu = getFeuTricoloreEleve(dems);
                const cv = accessibleDocuments.find((d) => d.eleveId === el.id && d.type === 'CV');
                const lm = accessibleDocuments.find(
                  (d) => d.eleveId === el.id && d.type === 'Lettre de motivation'
                );

                const studentEmail = el.ownerEmail || u?.email || '';
                const canSendInvite =
                  currentUser && currentUser.role !== 'eleve' && Boolean(studentEmail) && !el.ownerUid;
                const stageInfo = getEffectiveStageDateInfo(el, cls, state.groupes);
                const ref = getEffectiveReferentInfo(el, cls, state.groupes, state.utilisateurs).user;

                return (
                  <div key={el.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {u?.nom} {u?.prenom}
                          {el.statut === 'archive' && (
                            <span className="ml-1.5 text-xs font-normal text-slate-500">(Archivé)</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {cls?.nom ?? '—'} {grps.length > 0 ? `· ${grps.map((g) => g.nom).join(', ')}` : ''}
                          {ref ? ` · Réf. ${ref.prenom} ${ref.nom}` : ''}
                        </p>
                        {(stageInfo.source === 'eleve' || stageInfo.source === 'groupe') && (
                          <p className="text-[11px] font-medium text-[#192F59] mt-0.5 tabular-nums">
                            Stage : {formatDateFR(stageInfo.date)} ({stageInfo.source === 'eleve' ? 'date élève' : stageInfo.groupeNom})
                          </p>
                        )}
                      </div>
                      <FeuTricoloreBadge feu={feu} demandes={dems} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-600 tabular-nums">{dems.length} demande(s)</span>
                      <span className="text-slate-300">·</span>
                      <span className="inline-flex items-center gap-1">
                        CV: <DocumentStatusBadge statut={cv?.statut ?? 'À produire'} />
                      </span>
                      <span className="inline-flex items-center gap-1">
                        LM: <DocumentStatusBadge statut={lm?.statut ?? 'À produire'} />
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('fiche_eleve', el.id)}
                        className="flex-1 rounded-lg bg-[#EEF3FA] py-2.5 text-xs font-semibold text-[#192F59] hover:bg-[#27874B] hover:text-white transition-colors"
                      >
                        Ouvrir la fiche élève
                      </button>
                      {canSendInvite && (
                        <button
                          type="button"
                          onClick={() =>
                            setInviteTarget({
                              email: studentEmail,
                              role: 'eleve',
                              nom: u?.nom,
                              prenom: u?.prenom,
                              eleveId: el.id,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#27874B]/40 bg-white px-3 py-2.5 text-xs font-semibold text-[#192F59] hover:bg-slate-50 shrink-0"
                        >
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lien compte</span>
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              title: `Supprimer ${u?.prenom ?? ''} ${u?.nom ?? 'cet élève'}`.trim(),
                              description:
                                'Vous êtes sur le point de supprimer définitivement ce dossier élève et toutes ses données associées.',
                              details: [
                                `Classe : ${cls?.nom ?? '—'}`,
                                `Documents supprimés : ${accessibleDocuments.filter((d) => d.eleveId === el.id).length} fiche(s) document`,
                                `Demandes de stage supprimées : ${dems.length}`,
                                'Le compte de connexion élève associé sera également supprimé.',
                              ],
                              confirmLabel: 'Supprimer l’élève',
                              onConfirm: async () => {
                                try {
                                  await dataService.deleteElevePermanently(el.id, currentUser!.id);
                                  await refreshState();
                                  notify('Dossier élève supprimé définitivement.', 'info');
                                } catch (err) {
                                  notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
                                }
                              },
                            })
                          }
                          className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-2.5 text-red-600 hover:bg-red-50 shrink-0"
                          title="Supprimer définitivement cet élève"
                          aria-label={`Supprimer ${u?.prenom ?? ''} ${u?.nom ?? ''}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Vue tableau ordinateur / tablette */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">ID Pronote</th>
                    <th className="px-4 py-3">Élève</th>
                    <th className="px-4 py-3">Classe &amp; groupe</th>
                    <th className="px-4 py-3">Statut stage</th>
                    <th className="px-4 py-3 text-right">Demandes</th>
                    <th className="px-4 py-3">CV</th>
                    <th className="px-4 py-3">Lettre</th>
                    <th className="px-4 py-3">Référent</th>
                    <th className="px-4 py-3 text-right">Fiche</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEleves.map((el) => {
                    const u = state.utilisateurs.find((x) => x.id === el.utilisateurId);
                    const cls = state.classes.find((c) => c.id === el.classeId);
                    const grps = state.groupes.filter((g) => el.groupeIds.includes(g.id));
                    const dems = accessibleDemandes.filter((d) => d.eleveId === el.id);
                    const feu = getFeuTricoloreEleve(dems);
                    const cv = accessibleDocuments.find((d) => d.eleveId === el.id && d.type === 'CV');
                    const lm = accessibleDocuments.find(
                      (d) => d.eleveId === el.id && d.type === 'Lettre de motivation'
                    );
                    const ref = getEffectiveReferentInfo(el, cls, state.groupes, state.utilisateurs).user;
                    const studentEmail = el.ownerEmail || u?.email || '';
                    const canSendInvite =
                      currentUser && currentUser.role !== 'eleve' && Boolean(studentEmail) && !el.ownerUid;
                    const stageInfo = getEffectiveStageDateInfo(el, cls, state.groupes);

                    return (
                      <tr key={el.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {el.identifiantPronote}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {u?.nom} {u?.prenom}
                            {el.statut === 'archive' && (
                              <span className="ml-2 text-xs font-normal text-slate-500">(Archivé)</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 truncate max-w-xs">
                            {el.projetProfessionnel}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800 whitespace-nowrap">
                            {cls?.nom ?? '—'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {grps.map((g) => g.nom).join(', ') || 'Aucun groupe'}
                          </div>
                          {(stageInfo.source === 'eleve' || stageInfo.source === 'groupe') && (
                            <div className="text-[11px] font-medium text-[#192F59] tabular-nums">
                              Stage : {formatDateFR(stageInfo.date)} ({stageInfo.source === 'eleve' ? 'élève' : stageInfo.groupeNom})
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <FeuTricoloreBadge feu={feu} demandes={dems} />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-800">
                          {dems.length}
                        </td>
                        <td className="px-4 py-3">
                          <DocumentStatusBadge statut={cv?.statut ?? 'À produire'} />
                        </td>
                        <td className="px-4 py-3">
                          <DocumentStatusBadge statut={lm?.statut ?? 'À produire'} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {ref ? `${ref.prenom} ${ref.nom}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canSendInvite && (
                              <button
                                type="button"
                                onClick={() =>
                                  setInviteTarget({
                                    email: studentEmail,
                                    role: 'eleve',
                                    nom: u?.nom,
                                    prenom: u?.prenom,
                                    eleveId: el.id,
                                  })
                                }
                                title="Envoyer un lien de création de compte"
                                className="inline-flex items-center gap-1 rounded-md border border-[#27874B]/40 bg-white px-2.5 py-1.5 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap"
                              >
                                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Lien compte</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => navigate('fiche_eleve', el.id)}
                              className="rounded-md bg-[#EEF3FA] px-3 py-1.5 text-xs font-medium text-[#192F59] hover:bg-[#27874B] hover:text-white transition-colors whitespace-nowrap"
                            >
                              Ouvrir
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    title: `Supprimer ${u?.prenom ?? ''} ${u?.nom ?? 'cet élève'}`.trim(),
                                    description:
                                      'Vous êtes sur le point de supprimer définitivement ce dossier élève et toutes ses données associées.',
                                    details: [
                                      `Classe : ${cls?.nom ?? '—'}`,
                                      `Documents supprimés : ${accessibleDocuments.filter((d) => d.eleveId === el.id).length} fiche(s) document`,
                                      `Demandes de stage supprimées : ${dems.length}`,
                                      'Le compte de connexion élève associé sera également supprimé.',
                                    ],
                                    confirmLabel: 'Supprimer l’élève',
                                    onConfirm: async () => {
                                      try {
                                        await dataService.deleteElevePermanently(el.id, currentUser!.id);
                                        await refreshState();
                                        notify('Dossier élève supprimé définitivement.', 'info');
                                      } catch (err) {
                                        notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
                                      }
                                    },
                                  })
                                }
                                title="Supprimer définitivement cet élève"
                                aria-label={`Supprimer ${u?.prenom ?? ''} ${u?.nom ?? ''}`}
                                className="rounded-md p-1.5 text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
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

      {/* Modale d'ajout manuel d'un élève */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
              <h2 className="text-lg font-semibold text-[#192F59]">Ajouter un élève</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateEleve} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nom *</label>
                  <input
                    type="text"
                    required
                    value={newNom}
                    onChange={(e) => setNewNom(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Prénom *</label>
                  <input
                    type="text"
                    required
                    value={newPrenom}
                    onChange={(e) => setNewPrenom(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Identifiant Pronote</label>
                  <input
                    type="text"
                    value={newPronote}
                    onChange={(e) => setNewPronote(e.target.value)}
                    placeholder="Ex. PRN-2050"
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date de naissance</label>
                  <input
                    type="date"
                    value={newDob}
                    onChange={(e) => setNewDob(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Classe *</label>
                  <select
                    required
                    value={newClasseId}
                    onChange={(e) => {
                      setNewClasseId(e.target.value);
                      setNewGroupeId('');
                    }}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {accessibleClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Groupe</label>
                  <select
                    value={newGroupeId}
                    onChange={(e) => setNewGroupeId(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Aucun groupe</option>
                    {state.groupes
                      .filter((g) => g.classeId === newClasseId)
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.nom}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">Professeur référent</label>
                <select
                  value={newReferentId}
                  onChange={(e) => setNewReferentId(e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Hériter du groupe / de la classe (si défini)</option>
                  {professeurs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatReferentLabel(p)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 space-y-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email de connexion de l’élève (optionnel)
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Ex. prenom.nom@etablissement.fr ou @gmail.com"
                  className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {newEmail.trim() && (
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={openInviteAfterCreate}
                      onChange={(e) => setOpenInviteAfterCreate(e.target.checked)}
                    />
                    <span>Générer le lien de création de compte juste après l’ajout</span>
                  </label>
                )}
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date de début de stage personnalisée (optionnel — sinon hérite du groupe/classe)
                </label>
                <input
                  type="date"
                  value={newDateDebutStage}
                  onChange={(e) => setNewDateDebutStage(e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">Projet professionnel</label>
                <input
                  type="text"
                  value={newProjet}
                  onChange={(e) => setNewProjet(e.target.value)}
                  placeholder="Ex. Dessinateur CAO en bureau d’études mécanique"
                  className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creating}
                  className="w-full sm:w-auto rounded-lg border border-slate-300 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full sm:w-auto rounded-lg bg-[#192F59] px-4 py-2.5 sm:py-2 text-sm font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                >
                  {creating ? 'Création…' : 'Créer l’élève'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <InviteLinkModal target={inviteTarget} onClose={() => setInviteTarget(null)} />
      <ConfirmDeleteModal config={confirmDelete} onClose={() => setConfirmDelete(null)} />
    </div>
  );
};
