import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Link2,
  Mail,
  Plus,
  Save,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { ConfirmDeleteConfig, ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { InviteLinkModal, InviteTarget } from '../components/InviteLinkModal';
import { roleLabel, useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { INVITE_SENDER_EMAIL } from '../services/firebase';
import { ModeAuthentification, NiveauClasse, RoleUtilisateur } from '../types';
import {
  downloadTextFile,
  formatDateFR,
  formatDateTimeFR,
  formatReferentLabel,
  getEligibleReferents,
} from '../utils/helpers';

export const AdministrationScreen: React.FC = () => {
  const { state, refreshState, currentUser, navigate, notify } = useApp();
  const [tab, setTab] = useState<'classes' | 'comptes' | 'journal' | 'sauvegarde' | 'suppression'>('classes');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteConfig | null>(null);

  // Création classe
  const [clsNom, setClsNom] = useState('');
  const [clsNiveau, setClsNiveau] = useState<NiveauClasse>('Bac Pro');
  const [clsAnnee, setClsAnnee] = useState('2026-2027');
  const [clsDateStage, setClsDateStage] = useState('2027-01-15');
  const [clsReferentId, setClsReferentId] = useState('');

  // Modification date stage & référent classe
  const [editingClasseDateId, setEditingClasseDateId] = useState<string | null>(null);
  const [editingClasseDateVal, setEditingClasseDateVal] = useState('');
  const [editingClasseRefId, setEditingClasseRefId] = useState<string | null>(null);
  const [editingClasseRefVal, setEditingClasseRefVal] = useState('');
  const [applyClasseRefToEleves, setApplyClasseRefToEleves] = useState(true);

  // Création & modification groupe
  const [grpNom, setGrpNom] = useState('');
  const [grpClasseId, setGrpClasseId] = useState(state.classes[0]?.id ?? '');
  const [grpDateStage, setGrpDateStage] = useState('');
  const [grpReferentId, setGrpReferentId] = useState('');
  const [editingGroupeDateId, setEditingGroupeDateId] = useState<string | null>(null);
  const [editingGroupeDateVal, setEditingGroupeDateVal] = useState('');
  const [editingGroupeRefId, setEditingGroupeRefId] = useState<string | null>(null);
  const [editingGroupeRefVal, setEditingGroupeRefVal] = useState('');
  const [applyGroupeRefToEleves, setApplyGroupeRefToEleves] = useState(true);

  // Création / préinscription utilisateur
  const [usrNom, setUsrNom] = useState('');
  const [usrPrenom, setUsrPrenom] = useState('');
  const [usrEmail, setUsrEmail] = useState('');
  const [usrRole, setUsrRole] = useState<RoleUtilisateur>('professeur');
  const [usrMode, setUsrMode] = useState<ModeAuthentification>('local');
  const [openInviteAfterCreate, setOpenInviteAfterCreate] = useState(true);
  const [inviteTarget, setInviteTarget] = useState<InviteTarget | null>(null);

  // Filtre journal
  const [journalFilter, setJournalFilter] = useState('');

  // Afficher les comptes d'encadrement + tous les comptes en attente d'activation (ex: connexion Google non encore pré-inscrite)
  const managedUsers = useMemo(
    () => state.utilisateurs.filter((u) => u.role !== 'eleve' || u.statut === 'inactif'),
    [state.utilisateurs]
  );

  const preinscriptions = state.preinscriptions ?? [];

  const eligibleReferents = useMemo(
    () => getEligibleReferents(state.utilisateurs),
    [state.utilisateurs]
  );

  const filteredJournal = useMemo(() => {
    const q = journalFilter.trim().toLowerCase();
    return state.journal.filter((j) => {
      if (!q) return true;
      return `${j.action} ${j.details}`.toLowerCase().includes(q);
    });
  }, [state.journal, journalFilter]);

  if (!currentUser) return null;

  const isAdmin = currentUser.role === 'admin';

  const handleCreateClasse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsNom.trim()) return;
    setBusy(true);
    try {
      await dataService.createClasse(
        {
          nom: clsNom.trim(),
          niveau: clsNiveau,
          anneeScolaire: clsAnnee.trim(),
          dateDebutStage: clsDateStage,
          ...(clsReferentId ? { professeurReferentId: clsReferentId } : {}),
        },
        currentUser.id
      );
      await refreshState();
      setClsNom('');
      setClsReferentId('');
      notify('Classe créée.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la création.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const requestDeleteClasse = (classeId: string) => {
    const cls = state.classes.find((c) => c.id === classeId);
    if (!cls) return;
    const elevesCount = state.eleves.filter((e) => e.classeId === classeId).length;
    const groupesCount = state.groupes.filter((g) => g.classeId === classeId).length;

    if (elevesCount > 0 && !isAdmin) {
      notify(
        `Impossible de supprimer « ${cls.nom} » : ${elevesCount} élève(s) y sont encore rattachés. Déplacez-les d’abord ou demandez à un administrateur.`,
        'error'
      );
      return;
    }

    setConfirmDelete({
      title: `Supprimer la classe « ${cls.nom} »`,
      description:
        elevesCount > 0
          ? `Attention : cette classe contient encore ${elevesCount} élève(s). En confirmant, la classe, ses groupes et l’ensemble des dossiers élèves associés seront définitivement supprimés.`
          : `Vous êtes sur le point de supprimer définitivement la classe « ${cls.nom} » ainsi que ses groupes pédagogiques.`,
      details: [
        `Classe : ${cls.nom} (${cls.niveau} · ${cls.anneeScolaire})`,
        `Groupes pédagogiques supprimés : ${groupesCount}`,
        ...(elevesCount > 0
          ? [
              `Élèves supprimés définitivement : ${elevesCount} (avec leurs documents, fichiers joints, demandes et historiques)`,
            ]
          : ['Aucun élève rattaché à cette classe']),
      ],
      confirmLabel: 'Supprimer la classe',
      onConfirm: async () => {
        setBusy(true);
        try {
          if (elevesCount > 0) {
            const res = await dataService.deleteClasseWithData(classeId, currentUser.id);
            await refreshState();
            notify(
              `Classe « ${cls.nom} » supprimée (${res.deletedEleves} élève(s), ${res.deletedGroupes} groupe(s)).`,
              'info'
            );
          } else {
            await dataService.deleteClasse(classeId, currentUser.id);
            await refreshState();
            notify(`Classe « ${cls.nom} » supprimée.`, 'info');
          }
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleSaveClasseDate = async (classeId: string) => {
    setBusy(true);
    try {
      await dataService.updateClasse(classeId, { dateDebutStage: editingClasseDateVal }, currentUser.id);
      await refreshState();
      setEditingClasseDateId(null);
      notify('Date de début de stage de la classe mise à jour.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveClasseReferent = async (classeId: string, nextRefId: string, applyToEleves: boolean) => {
    setBusy(true);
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
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour du référent.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGroupe = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClasseId = grpClasseId || state.classes[0]?.id;
    if (!grpNom.trim() || !targetClasseId) {
      notify('Veuillez d’abord créer une classe avant d’ajouter un groupe.', 'error');
      return;
    }
    setBusy(true);
    try {
      await dataService.createGroupe(
        {
          nom: grpNom.trim(),
          classeId: targetClasseId,
          ...(grpDateStage ? { dateDebutStage: grpDateStage } : {}),
          ...(grpReferentId ? { professeurReferentId: grpReferentId } : {}),
        },
        currentUser.id
      );
      await refreshState();
      setGrpNom('');
      setGrpDateStage('');
      setGrpReferentId('');
      notify('Groupe créé.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la création du groupe.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGroupeDate = async (groupeId: string, nextDate: string) => {
    setBusy(true);
    try {
      await dataService.updateGroupe(groupeId, { dateDebutStage: nextDate }, currentUser.id);
      await refreshState();
      setEditingGroupeDateId(null);
      notify(
        nextDate
          ? 'Date de début de stage du groupe mise à jour.'
          : 'Le groupe hérite désormais de la date de sa classe.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGroupeReferent = async (groupeId: string, nextRefId: string, applyToEleves: boolean) => {
    setBusy(true);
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
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour du référent.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGroupe = async (groupeId: string) => {
    setBusy(true);
    try {
      await dataService.deleteGroupe(groupeId, currentUser.id);
      await refreshState();
      notify('Groupe supprimé.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usrNom.trim() || !usrPrenom.trim() || !usrEmail.trim()) {
      notify('Nom, prénom et adresse email sont obligatoires.', 'error');
      return;
    }
    const targetEmail = usrEmail.trim().toLowerCase();
    const targetNom = usrNom.trim();
    const targetPrenom = usrPrenom.trim();
    const targetRole = usrRole;
    const targetClasses = targetRole === 'professeur' ? state.classes.map((c) => c.id) : undefined;
    const alreadyActivated = state.utilisateurs.some(
      (u) => u.email?.toLowerCase() === targetEmail && Boolean(u.uid)
    );

    setBusy(true);
    try {
      await dataService.createUtilisateur(
        {
          identifiant: '',
          nom: targetNom,
          prenom: targetPrenom,
          email: targetEmail,
          role: targetRole,
          statut: 'actif',
          modeAuthentification: usrMode,
          classeIdsGerees: targetClasses,
        },
        currentUser.id
      );
      await refreshState();
      setUsrNom('');
      setUsrPrenom('');
      setUsrEmail('');
      notify('Compte pré-inscrit / activé avec succès.', 'success');
      if (openInviteAfterCreate && !alreadyActivated) {
        setInviteTarget({
          email: targetEmail,
          role: targetRole,
          nom: targetNom,
          prenom: targetPrenom,
          classeIdsGerees: targetClasses,
        });
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la création du compte.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateUser = async (
    userId: string,
    patch: { role?: RoleUtilisateur; statut?: 'actif' | 'inactif'; modeAuthentification?: ModeAuthentification },
    successMsg: string
  ) => {
    setBusy(true);
    try {
      await dataService.updateUtilisateur(userId, patch, currentUser.id);
      await refreshState();
      notify(successMsg, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Modification impossible.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePreinscription = async (preId: string) => {
    setBusy(true);
    try {
      await dataService.deletePreinscription(preId, currentUser.id);
      await refreshState();
      notify('Pré-inscription annulée.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportBackup = async () => {
    setBusy(true);
    try {
      const payload = await dataService.exportBackupJSON(currentUser.id);
      await refreshState();
      const filename = `sauvegarde_suivi_stages_lpo_jules_verne_${new Date().toISOString().slice(0, 10)}.json`;
      downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
      notify('Sauvegarde JSON complète téléchargée.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de l’export.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleImportBackup = async (file: File) => {
    setBusy(true);
    try {
      const text = await file.text();
      await dataService.importBackupJSON(text, currentUser.id);
      await refreshState();
      notify('Sauvegarde importée dans Firestore et vérifiée avec succès.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Fichier de sauvegarde invalide.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#192F59]">Administration</h1>
          <p className="mt-1 text-sm text-slate-600">
            Gestion des classes, groupes, comptes utilisateurs, liens de création, journal d’audit et sauvegardes Firestore.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleExportBackup}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white hover:bg-[#162A50] whitespace-nowrap shrink-0 w-full sm:w-auto disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Exporter les données (JSON)</span>
        </button>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-full sm:w-fit">
        {(
          [
            { id: 'classes', label: 'Classes & Groupes' },
            { id: 'comptes', label: 'Comptes & Pré-inscriptions' },
            { id: 'journal', label: `Journal (${state.journal.length})` },
            { id: 'sauvegarde', label: 'Sauvegardes' },
            ...(isAdmin ? ([{ id: 'suppression', label: 'Suppression données' }] as const) : []),
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === item.id
                ? item.id === 'suppression'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-white text-[#192F59] shadow-sm'
                : item.id === 'suppression'
                  ? 'text-red-700 hover:bg-red-50'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Onglet Classes & Groupes */}
      {tab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Classes existantes</h2>
            {state.classes.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Aucune classe créée pour le moment. Créez une classe ci-dessous ou lancez un import CSV Pronote.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {state.classes.map((cls) => {
                  const count = state.eleves.filter((e) => e.classeId === cls.id).length;
                  const isEditingDate = editingClasseDateId === cls.id;
                  const isEditingRef = editingClasseRefId === cls.id;
                  const clsRefUser = cls.professeurReferentId
                    ? state.utilisateurs.find((u) => u.id === cls.professeurReferentId)
                    : undefined;
                  return (
                    <li key={cls.id} className="py-3 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{cls.nom}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {cls.niveau} · {cls.anneeScolaire} · Début stage :{' '}
                            <span className="font-medium text-slate-700">{formatDateFR(cls.dateDebutStage)}</span> · {count} élève(s)
                          </p>
                          <p className="text-xs text-slate-500">
                            Référent :{' '}
                            <span className="font-medium text-slate-700">
                              {clsRefUser ? `${clsRefUser.prenom} ${clsRefUser.nom}` : 'Non défini'}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingClasseRefId(isEditingRef ? null : cls.id);
                              setEditingClasseRefVal(cls.professeurReferentId ?? '');
                              setApplyClasseRefToEleves(true);
                              setEditingClasseDateId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Référent</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingClasseDateId(isEditingDate ? null : cls.id);
                              setEditingClasseDateVal(cls.dateDebutStage ?? '');
                              setEditingClasseRefId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
                          >
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Modifier date</span>
                          </button>
                          {count > 0 ? (
                            <button
                              type="button"
                              onClick={() => navigate('eleves')}
                              className="text-xs font-medium text-[#27874B] hover:underline whitespace-nowrap"
                              title="Déplacez d'abord les élèves avant de supprimer cette classe"
                            >
                              Déplacer les élèves
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => requestDeleteClasse(cls.id)}
                            className="p-1.5 rounded text-red-600 hover:bg-red-50 disabled:opacity-50"
                            title={
                              isAdmin && count > 0
                                ? 'Supprimer la classe et ses élèves (avec confirmation)'
                                : 'Supprimer la classe'
                            }
                            aria-label={`Supprimer ${cls.nom}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      {isEditingRef && (
                        <div className="space-y-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="text-xs font-medium text-slate-700" htmlFor={`cls-ref-${cls.id}`}>
                              Professeur référent :
                            </label>
                            <select
                              id={`cls-ref-${cls.id}`}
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
                              disabled={busy}
                              onClick={() => handleSaveClasseReferent(cls.id, editingClasseRefVal, applyClasseRefToEleves)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#192F59] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                            >
                              <Save className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Enregistrer</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setEditingClasseRefId(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Annuler</span>
                            </button>
                          </div>
                          {count > 0 && (
                            <label className="flex items-center gap-2 text-xs text-slate-600">
                              <input
                                type="checkbox"
                                checked={applyClasseRefToEleves}
                                onChange={(e) => setApplyClasseRefToEleves(e.target.checked)}
                              />
                              <span>Appliquer aussi ce référent aux {count} élève(s) de la classe</span>
                            </label>
                          )}
                        </div>
                      )}
                      {isEditingDate && (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                          <label className="text-xs font-medium text-slate-700" htmlFor={`cls-date-${cls.id}`}>
                            Nouveau début de stage :
                          </label>
                          <input
                            id={`cls-date-${cls.id}`}
                            type="date"
                            value={editingClasseDateVal}
                            onChange={(e) => setEditingClasseDateVal(e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSaveClasseDate(cls.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#192F59] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Enregistrer</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setEditingClasseDateId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Annuler</span>
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <form onSubmit={handleCreateClasse} className="pt-4 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">Ajouter une classe</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Nom (ex. Term Bac Pro MP3D)"
                  value={clsNom}
                  onChange={(e) => setClsNom(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={clsNiveau}
                  onChange={(e) => setClsNiveau(e.target.value as NiveauClasse)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="CAP">CAP</option>
                  <option value="Bac Pro">Bac Pro</option>
                </select>
                <input
                  type="text"
                  value={clsAnnee}
                  onChange={(e) => setClsAnnee(e.target.value)}
                  placeholder="Année scolaire"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  value={clsDateStage}
                  onChange={(e) => setClsDateStage(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={clsReferentId}
                  onChange={(e) => setClsReferentId(e.target.value)}
                  aria-label="Professeur référent de la nouvelle classe"
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">Professeur référent (optionnel)</option>
                  {eligibleReferents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatReferentLabel(p)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#27874B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1F723E] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Créer la classe</span>
              </button>
            </form>
          </div>

          {/* Groupes */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Groupes pédagogiques</h2>
            {state.groupes.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">Aucun groupe pédagogique défini.</p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {state.groupes.map((g) => {
                  const cls = state.classes.find((c) => c.id === g.classeId);
                  const isEditingGrpDate = editingGroupeDateId === g.id;
                  const isEditingGrpRef = editingGroupeRefId === g.id;
                  const hasCustomDate = Boolean(g.dateDebutStage?.trim());
                  const hasCustomRef = Boolean(g.professeurReferentId?.trim());
                  const grpRefUser = g.professeurReferentId
                    ? state.utilisateurs.find((u) => u.id === g.professeurReferentId)
                    : undefined;
                  const clsRefUser = cls?.professeurReferentId
                    ? state.utilisateurs.find((u) => u.id === cls.professeurReferentId)
                    : undefined;
                  const grpElevesCount = state.eleves.filter((e) => e.groupeIds.includes(g.id)).length;
                  return (
                    <li key={g.id} className="py-2.5 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{g.nom}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {cls?.nom ?? '—'} ·{' '}
                            {hasCustomDate ? (
                              <span className="font-medium text-[#192F59]">
                                Début stage : {formatDateFR(g.dateDebutStage)} (spécifique)
                              </span>
                            ) : (
                              <span>
                                Hérite de la classe ({formatDateFR(cls?.dateDebutStage)})
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">
                            Référent :{' '}
                            {hasCustomRef ? (
                              <span className="font-medium text-[#192F59]">
                                {grpRefUser ? `${grpRefUser.prenom} ${grpRefUser.nom}` : g.professeurReferentId} (spécifique)
                              </span>
                            ) : clsRefUser ? (
                              <span>
                                Hérite de la classe ({clsRefUser.prenom} {clsRefUser.nom})
                              </span>
                            ) : (
                              <span>Non défini</span>
                            )}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingGroupeRefId(isEditingGrpRef ? null : g.id);
                              setEditingGroupeRefVal(g.professeurReferentId ?? '');
                              setApplyGroupeRefToEleves(true);
                              setEditingGroupeDateId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Référent</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingGroupeDateId(isEditingGrpDate ? null : g.id);
                              setEditingGroupeDateVal(g.dateDebutStage || cls?.dateDebutStage || '');
                              setEditingGroupeRefId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-[#192F59] hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
                          >
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Modifier date</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteGroupe(g.id)}
                            className="p-1.5 rounded text-red-600 hover:bg-red-50 disabled:opacity-50"
                            aria-label={`Supprimer ${g.nom}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      {isEditingGrpRef && (
                        <div className="space-y-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={editingGroupeRefVal}
                              onChange={(e) => setEditingGroupeRefVal(e.target.value)}
                              aria-label={`Professeur référent pour ${g.nom}`}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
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
                              disabled={busy}
                              onClick={() =>
                                handleSaveGroupeReferent(g.id, editingGroupeRefVal, applyGroupeRefToEleves)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#192F59] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                            >
                              <Save className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Enregistrer</span>
                            </button>
                            {hasCustomRef && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSaveGroupeReferent(g.id, '', applyGroupeRefToEleves)}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                              >
                                Hériter de la classe
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setEditingGroupeRefId(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Annuler</span>
                            </button>
                          </div>
                          {grpElevesCount > 0 && (
                            <label className="flex items-center gap-2 text-xs text-slate-600">
                              <input
                                type="checkbox"
                                checked={applyGroupeRefToEleves}
                                onChange={(e) => setApplyGroupeRefToEleves(e.target.checked)}
                              />
                              <span>Appliquer aussi aux {grpElevesCount} élève(s) de ce groupe</span>
                            </label>
                          )}
                        </div>
                      )}
                      {isEditingGrpDate && (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                          <input
                            type="date"
                            value={editingGroupeDateVal}
                            onChange={(e) => setEditingGroupeDateVal(e.target.value)}
                            aria-label={`Date de début de stage pour ${g.nom}`}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy || !editingGroupeDateVal}
                            onClick={() => handleSaveGroupeDate(g.id, editingGroupeDateVal)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#192F59] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Enregistrer</span>
                          </button>
                          {hasCustomDate && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSaveGroupeDate(g.id, '')}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              Hériter de la classe
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setEditingGroupeDateId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Annuler</span>
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <form onSubmit={handleCreateGroupe} className="pt-4 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">Ajouter un groupe</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Nom du groupe"
                  value={grpNom}
                  onChange={(e) => setGrpNom(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={grpClasseId || state.classes[0]?.id || ''}
                  onChange={(e) => setGrpClasseId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {state.classes.length === 0 && <option value="">Aucune classe disponible</option>}
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-2">
                  <label className="text-xs text-slate-600 whitespace-nowrap" htmlFor="new-grp-stage-date">
                    Début de stage spécifique (optionnel) :
                  </label>
                  <input
                    id="new-grp-stage-date"
                    type="date"
                    value={grpDateStage}
                    onChange={(e) => setGrpDateStage(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <select
                  value={grpReferentId}
                  onChange={(e) => setGrpReferentId(e.target.value)}
                  aria-label="Professeur référent spécifique du groupe"
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">Professeur référent (hériter de la classe)</option>
                  {eligibleReferents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatReferentLabel(p)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy || state.classes.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#27874B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1F723E] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Créer le groupe</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Onglet Comptes utilisateurs */}
      {tab === 'comptes' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              Comptes équipes et demandes en attente ({managedUsers.length})
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Activez ici les nouveaux comptes en attente, ajustez les rôles ou envoyez un lien de création de compte aux utilisateurs non encore connectés.
            </p>

            {/* Vue cartes mobile */}
            <div className="md:hidden divide-y divide-slate-100">
              {managedUsers.map((u) => {
                const lockedAdmin = u.role === 'admin' && !isAdmin;
                return (
                  <div key={u.id} className="py-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-slate-900">
                          {u.prenom} {u.nom}
                        </p>
                        <p className="text-xs text-slate-500 font-mono break-all">
                          {u.email || u.identifiant} · {roleLabel(u.role)}
                        </p>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium shrink-0 ${
                          u.statut === 'actif'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {u.statut}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={u.role}
                        disabled={busy || lockedAdmin || u.id === currentUser.id}
                        onChange={(e) =>
                          handleUpdateUser(
                            u.id,
                            { role: e.target.value as RoleUtilisateur },
                            'Rôle du compte mis à jour.'
                          )
                        }
                        aria-label={`Rôle de ${u.prenom} ${u.nom}`}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:opacity-50"
                      >
                        <option value="eleve">Élève</option>
                        <option value="professeur">Professeur</option>
                        <option value="coordinateur">Coordinateur</option>
                        {(isAdmin || u.role === 'admin') && <option value="admin">Administrateur</option>}
                      </select>

                      <div className="flex items-center gap-2">
                        {u.email && !u.uid && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setInviteTarget({
                                email: u.email!,
                                role: u.role,
                                nom: u.nom,
                                prenom: u.prenom,
                                eleveId: state.eleves.find((el) => el.utilisateurId === u.id)?.id,
                                classeIdsGerees: u.classeIdsGerees,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#27874B]/40 bg-[#EEF3FA] px-2.5 py-1.5 text-xs font-medium text-[#192F59] hover:bg-[#27874B] hover:text-white disabled:opacity-50"
                          >
                            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Lien compte</span>
                          </button>
                        )}
                        {u.id !== currentUser.id && !lockedAdmin && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleUpdateUser(
                                u.id,
                                { statut: u.statut === 'actif' ? 'inactif' : 'actif' },
                                'Statut du compte modifié.'
                              )
                            }
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#27874B] hover:bg-slate-50 disabled:opacity-50"
                          >
                            {u.statut === 'actif' ? 'Désactiver' : 'Activer le compte'}
                          </button>
                        )}
                      </div>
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
                    <th className="px-4 py-2.5">Nom &amp; Prénom</th>
                    <th className="px-4 py-2.5">Email de connexion</th>
                    <th className="px-4 py-2.5">Rôle</th>
                    <th className="px-4 py-2.5">Mode auth</th>
                    <th className="px-4 py-2.5">Statut</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {managedUsers.map((u) => {
                    const lockedAdmin = u.role === 'admin' && !isAdmin;
                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {u.prenom} {u.nom}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {u.email || u.identifiant}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <select
                            value={u.role}
                            disabled={busy || lockedAdmin || u.id === currentUser.id}
                            onChange={(e) =>
                              handleUpdateUser(
                                u.id,
                                { role: e.target.value as RoleUtilisateur },
                                'Rôle du compte mis à jour.'
                              )
                            }
                            aria-label={`Rôle de ${u.prenom} ${u.nom}`}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-50"
                          >
                            <option value="eleve">Élève</option>
                            <option value="professeur">Professeur</option>
                            <option value="coordinateur">Coordinateur</option>
                            {(isAdmin || u.role === 'admin') && <option value="admin">Administrateur</option>}
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <select
                            value={u.modeAuthentification}
                            disabled={busy || lockedAdmin}
                            onChange={(e) =>
                              handleUpdateUser(
                                u.id,
                                { modeAuthentification: e.target.value as ModeAuthentification },
                                'Mode d’authentification mis à jour.'
                              )
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-50"
                          >
                            <option value="google">Google</option>
                            <option value="ENT">ENT</option>
                            <option value="local">local</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <span
                            className={`rounded px-2 py-0.5 font-medium ${
                              u.statut === 'actif'
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {u.statut === 'inactif' ? 'en attente / inactif' : 'actif'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-3">
                            {u.email && !u.uid && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setInviteTarget({
                                    email: u.email!,
                                    role: u.role,
                                    nom: u.nom,
                                    prenom: u.prenom,
                                    eleveId: state.eleves.find((el) => el.utilisateurId === u.id)?.id,
                                    classeIdsGerees: u.classeIdsGerees,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#192F59] hover:underline disabled:opacity-50"
                              >
                                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Lien de création</span>
                              </button>
                            )}
                            {u.id !== currentUser.id && !lockedAdmin && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleUpdateUser(
                                    u.id,
                                    { statut: u.statut === 'actif' ? 'inactif' : 'actif' },
                                    'Statut du compte modifié.'
                                  )
                                }
                                className="text-xs font-medium text-[#27874B] hover:underline disabled:opacity-50"
                              >
                                {u.statut === 'actif' ? 'Désactiver' : 'Activer le compte'}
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
          </div>

          <form onSubmit={handleCreateUser} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Pré-inscrire un compte encadrant &amp; envoyer un lien de création
            </h3>
            <p className="text-xs text-slate-500">
              Saisissez l’adresse email du professeur, coordinateur ou administrateur : son accès sera activé automatiquement avec le rôle choisi lorsqu’il créera son mot de passe (via le lien d’activation) ou se connectera avec Google.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <input
                type="text"
                required
                placeholder="Nom *"
                value={usrNom}
                onChange={(e) => setUsrNom(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Prénom *"
                value={usrPrenom}
                onChange={(e) => setUsrPrenom(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                placeholder="Email de connexion *"
                value={usrEmail}
                onChange={(e) => setUsrEmail(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={usrRole}
                onChange={(e) => setUsrRole(e.target.value as RoleUtilisateur)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="professeur">Professeur</option>
                <option value="coordinateur">Coordinateur</option>
                {isAdmin && <option value="admin">Administrateur</option>}
              </select>
              <select
                value={usrMode}
                onChange={(e) => setUsrMode(e.target.value as ModeAuthentification)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="local">Adresse e-mail &amp; mot de passe</option>
                <option value="google">Connexion Google</option>
                <option value="ENT">Mode ENT</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={openInviteAfterCreate}
                onChange={(e) => setOpenInviteAfterCreate(e.target.checked)}
              />
              <span>Ouvrir la fenêtre de génération du lien de création de compte juste après l’enregistrement</span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#192F59] px-4 py-2 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Pré-inscrire le compte</span>
            </button>
          </form>

          {preinscriptions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#27874B]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Pré-inscriptions en attente de création / première connexion ({preinscriptions.length})
                  </h3>
                </div>
                <span className="text-xs text-slate-500">
                  Expéditeur messagerie : <span className="font-mono font-medium text-[#192F59]">{INVITE_SENDER_EMAIL}</span>
                </span>
              </div>
              <ul className="divide-y divide-slate-100 text-xs">
                {preinscriptions.map((pre) => (
                  <li key={pre.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-medium text-slate-900 break-all">{pre.email}</span>
                      <span className="text-slate-500">
                        {' '}
                        · {pre.prenom ?? ''} {pre.nom ?? ''} · {roleLabel(pre.role)}
                        {pre.inviteSentAt ? ` · Lien généré le ${formatDateTimeFR(pre.inviteSentAt)}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setInviteTarget({
                            email: pre.email,
                            role: pre.role,
                            nom: pre.nom,
                            prenom: pre.prenom,
                            eleveId: pre.eleveId,
                            classeIdsGerees: pre.classeIdsGerees,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#27874B]/40 bg-[#EEF3FA] px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-[#27874B] hover:text-white disabled:opacity-50"
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{pre.inviteSentAt ? 'Renvoyer le lien' : 'Lien de création'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeletePreinscription(pre.id)}
                        className="text-xs font-medium text-red-600 hover:underline w-fit disabled:opacity-50"
                      >
                        Annuler
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Onglet Journal */}
      {tab === 'journal' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Journal des actions sensibles</h2>
            <input
              type="search"
              value={journalFilter}
              onChange={(e) => setJournalFilter(e.target.value)}
              placeholder="Filtrer par action ou détail…"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-full sm:w-72"
            />
          </div>

          {/* Vue cartes mobile */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredJournal.map((j) => {
              const u = state.utilisateurs.find((x) => x.id === j.utilisateurId);
              return (
                <div key={j.id} className="py-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#192F59]">
                      {j.action}
                      {j.annule && <span className="ml-1 text-slate-400">(annulé)</span>}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {formatDateTimeFR(j.date)}
                    </span>
                  </div>
                  <p className="font-medium text-slate-800">
                    {u ? `${u.prenom} ${u.nom}` : 'Système'}
                  </p>
                  <p className="text-slate-600">{j.details}</p>
                </div>
              );
            })}
          </div>

          {/* Vue tableau bureau */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Auteur</th>
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredJournal.map((j) => {
                  const u = state.utilisateurs.find((x) => x.id === j.utilisateurId);
                  return (
                    <tr key={j.id}>
                      <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateTimeFR(j.date)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-medium text-slate-800">
                        {u ? `${u.prenom} ${u.nom}` : 'Système'}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[#192F59] whitespace-nowrap">
                        {j.action}
                        {j.annule && <span className="ml-1 text-slate-400">(annulé)</span>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{j.details}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Onglet Sauvegardes */}
      {tab === 'sauvegarde' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Exporter les données</h2>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Télécharge un fichier JSON complet contenant les classes, groupes, fiches élèves, documents, fichiers joints stockés dans Firestore, demandes et le journal d’audit.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleExportBackup}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>Exporter les données</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Importer une sauvegarde</h2>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Vérifie strictement la structure JSON et l’intégrité des relations avant de restaurer les données dans la base Firestore de l’établissement.
              </p>
            </div>
            <label className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[#27874B] px-4 py-2 text-xs font-medium text-white hover:bg-[#1F723E] cursor-pointer">
              <Upload className="h-4 w-4" />
              <span>Importer une sauvegarde</span>
              <input
                type="file"
                accept=".json,application/json"
                disabled={busy}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportBackup(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      )}
      {/* Onglet Suppression données (Administrateur uniquement) */}
      {tab === 'suppression' && isAdmin && (() => {
        const archivedCount = state.eleves.filter((e) => e.statut === 'archive').length;
        const snapshotsCount = (state.importSnapshots ?? []).length;
        const historiquesCount = state.historiqueClasses.length;

        return (
          <div className="space-y-5">
            <div className="rounded-xl border border-red-200 bg-red-50/80 p-4 sm:p-5 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs sm:text-sm text-red-900 space-y-1">
                <p className="font-semibold">Zone de suppression administrateur — Opérations irréversibles</p>
                <p>
                  Avant toute suppression massive, il est vivement recommandé de télécharger une sauvegarde JSON complète depuis le bouton <strong>Exporter les données (JSON)</strong> en haut de la page.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Carte Classes */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Données des classes</h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Supprime toutes les classes, leurs groupes pédagogiques et les dossiers élèves qui y sont rattachés.
                  </p>
                  <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1 tabular-nums">
                    <p>Classes : <strong>{state.classes.length}</strong></p>
                    <p>Groupes : <strong>{state.groupes.length}</strong></p>
                    <p>Élèves rattachés : <strong>{state.eleves.length}</strong></p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || (state.classes.length === 0 && state.groupes.length === 0)}
                  onClick={() =>
                    setConfirmDelete({
                      title: 'Supprimer toutes les classes',
                      description:
                        'Cette action supprimera définitivement toutes les classes, tous les groupes pédagogiques, ainsi que tous les élèves rattachés et leurs données.',
                      details: [
                        `Classes supprimées : ${state.classes.length}`,
                        `Groupes supprimés : ${state.groupes.length}`,
                        `Élèves supprimés (actifs et archivés) : ${state.eleves.length}`,
                        `Documents et demandes supprimés : ${state.documents.length} document(s), ${state.demandes.length} demande(s)`,
                      ],
                      confirmLabel: 'Supprimer toutes les classes',
                      onConfirm: async () => {
                        setBusy(true);
                        try {
                          const res = await dataService.deleteAllClassesAndGroupes(currentUser.id);
                          await refreshState();
                          notify(
                            `Suppression terminée : ${res.deletedClasses} classe(s), ${res.deletedGroupes} groupe(s), ${res.deletedEleves} élève(s).`,
                            'info'
                          );
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.', 'error');
                        } finally {
                          setBusy(false);
                        }
                      },
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Supprimer toutes les classes</span>
                </button>
              </div>

              {/* Carte Élèves */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Données des élèves</h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Supprime tous les dossiers élèves (actifs et archivés), leurs documents, fichiers joints, demandes de stage et comptes élèves, tout en conservant les classes.
                  </p>
                  <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1 tabular-nums">
                    <p>Élèves (total) : <strong>{state.eleves.length}</strong></p>
                    <p>Documents : <strong>{state.documents.length}</strong></p>
                    <p>Demandes de stage : <strong>{state.demandes.length}</strong></p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || state.eleves.length === 0}
                  onClick={() =>
                    setConfirmDelete({
                      title: 'Supprimer tous les élèves',
                      description:
                        'Cette action supprimera définitivement tous les élèves (actifs et archivés), leurs documents déposés, demandes de stage, historiques et comptes élèves. Les classes et comptes encadrants seront conservés.',
                      details: [
                        `Dossiers élèves supprimés : ${state.eleves.length}`,
                        `Documents et fichiers joints supprimés : ${state.documents.length} fiche(s) document`,
                        `Demandes de stage supprimées : ${state.demandes.length}`,
                      ],
                      confirmLabel: 'Supprimer tous les élèves',
                      onConfirm: async () => {
                        setBusy(true);
                        try {
                          const count = await dataService.deleteAllElevesAndData(currentUser.id);
                          await refreshState();
                          notify(`Suppression terminée : ${count} dossier(s) élève(s) supprimé(s).`, 'info');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.', 'error');
                        } finally {
                          setBusy(false);
                        }
                      },
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Supprimer tous les élèves</span>
                </button>
              </div>

              {/* Carte Archives */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Données archivées</h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Supprime les dossiers d’élèves archivés ou purge également l’historique des changements de classe et les instantanés d’import Pronote.
                  </p>
                  <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1 tabular-nums">
                    <p>Élèves archivés : <strong>{archivedCount}</strong></p>
                    <p>Historiques de classes : <strong>{historiquesCount}</strong></p>
                    <p>Instantanés d’import : <strong>{snapshotsCount}</strong></p>
                  </div>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={busy || archivedCount === 0}
                    onClick={() =>
                      setConfirmDelete({
                        title: 'Supprimer les élèves archivés',
                        description:
                          'Cette action supprimera définitivement tous les dossiers élèves marqués comme archivés ainsi que leurs documents, fichiers et demandes de stage. Les élèves actifs ne sont pas touchés.',
                        details: [
                          `Dossiers archivés à supprimer : ${archivedCount}`,
                        ],
                        confirmLabel: `Supprimer les ${archivedCount} archive(s)`,
                        onConfirm: async () => {
                          setBusy(true);
                          try {
                            const count = await dataService.deleteArchivedEleves(currentUser.id);
                            await refreshState();
                            notify(`${count} dossier(s) élève(s) archivé(s) supprimé(s).`, 'info');
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.', 'error');
                          } finally {
                            setBusy(false);
                          }
                        },
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Supprimer les élèves archivés ({archivedCount})</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || (archivedCount === 0 && historiquesCount === 0 && snapshotsCount === 0)}
                    onClick={() =>
                      setConfirmDelete({
                        title: 'Purger toutes les archives & historiques',
                        description:
                          'Cette action supprimera définitivement les élèves archivés, l’intégralité de l’historique des changements de classe ainsi que les instantanés permettant d’annuler un import CSV.',
                        details: [
                          `Élèves archivés supprimés : ${archivedCount}`,
                          `Historiques de classes supprimés : ${historiquesCount}`,
                          `Instantanés d’import Pronote purgés : ${snapshotsCount}`,
                        ],
                        confirmLabel: 'Purger toutes les archives',
                        onConfirm: async () => {
                          setBusy(true);
                          try {
                            const res = await dataService.purgeArchivesAndHistories(currentUser.id);
                            await refreshState();
                            notify(
                              `Archives purgées : ${res.deletedArchivedEleves} élève(s) archivé(s), ${res.deletedHistoriques} historique(s), ${res.clearedSnapshots} instantané(s).`,
                              'info'
                            );
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Erreur lors de la purge.', 'error');
                          } finally {
                            setBusy(false);
                          }
                        },
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Purger toutes les archives</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <InviteLinkModal target={inviteTarget} onClose={() => setInviteTarget(null)} />
      <ConfirmDeleteModal config={confirmDelete} onClose={() => setConfirmDelete(null)} />
    </div>
  );
};
