import { sendSignInLinkToEmail, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AppDatabaseState,
  Classe,
  DemandeStage,
  DocumentRecherche,
  Eleve,
  ExportBackupPayload,
  FichierJoint,
  Groupe,
  HistoriqueClasse,
  ImportBatchSnapshot,
  ImportMappingPronote,
  Invitation,
  JournalAction,
  ModeAuthentification,
  NiveauClasse,
  Preinscription,
  RoleUtilisateur,
  StatutDocument,
  TypeActionJournal,
  TypeDocument,
  Utilisateur,
} from '../types';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  emailToPreinscriptionId,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { getPublicAppBaseUrl } from '../utils/helpers';

export const APP_BACKUP_KEY = 'lpo_jules_verne_suivi_stages_prod_v1';
export const MAX_FILE_SIZE_BYTES = 700 * 1024; // 700 Ko (sous la limite 1 MiB Firestore)

export interface PronoteImportRowInput {
  identifiantPronote: string;
  nom: string;
  prenom: string;
  classe: string;
  groupe: string;
  dateNaissance: string;
  email?: string;
}

export interface PronoteImportReport {
  batchId: string;
  crees: number;
  misAJour: number;
  ignores: number;
  doublonsDetectes: Array<{ ligne: number; identifiant: string; nomComplet: string; raison: string }>;
  erreurs: Array<{ ligne: number; raison: string }>;
}

function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeEmail(email?: string | null): string {
  return (email ?? '').trim().toLowerCase();
}

function clip(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

function buildIdentifiant(prenom: string, nom: string, existing: Utilisateur[]): string {
  const cleanP = normalizeText(prenom).replace(/[^a-z0-9]/g, '');
  const cleanN = normalizeText(nom).replace(/[^a-z0-9]/g, '');
  const base = [cleanP, cleanN].filter(Boolean).join('.') || 'utilisateur';
  let candidate = base.slice(0, 90);
  let count = 1;
  while (existing.some((u) => u.identifiant === candidate)) {
    count++;
    candidate = `${base.slice(0, 85)}${count}`;
  }
  return candidate;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Impossible de lire le fichier sélectionné.'));
    reader.readAsDataURL(file);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

// Wrappers Firestore avec gestion d'erreur structurée obligatoire
async function fsGetDoc<T>(path: string, id: string): Promise<T | null> {
  const fullPath = `${path}/${id}`;
  try {
    const snap = await getDoc(doc(db, path, id));
    return snap.exists() ? (snap.data() as T) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, fullPath);
  }
}

async function fsGetDocs<T>(q: ReturnType<typeof query>, path: string): Promise<T[]> {
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function fsSetDoc(path: string, id: string, data: Record<string, unknown>): Promise<void> {
  const fullPath = `${path}/${id}`;
  try {
    await setDoc(doc(db, path, id), stripUndefined(data));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, fullPath);
  }
}

async function fsUpdateDoc(path: string, id: string, data: Record<string, unknown>): Promise<void> {
  const fullPath = `${path}/${id}`;
  try {
    await updateDoc(doc(db, path, id), stripUndefined(data));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, fullPath);
  }
}

async function fsDeleteDoc(path: string, id: string): Promise<void> {
  const fullPath = `${path}/${id}`;
  try {
    await deleteDoc(doc(db, path, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, fullPath);
  }
}

async function fsUpsertDoc(
  path: string,
  id: string,
  dataWithoutTimestamps: Record<string, unknown>
): Promise<void> {
  const existing = await fsGetDoc<Record<string, unknown>>(path, id);
  if (existing) {
    await fsUpdateDoc(path, id, {
      ...dataWithoutTimestamps,
      updatedAt: serverTimestamp(),
    });
  } else {
    await fsSetDoc(path, id, {
      ...dataWithoutTimestamps,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export function emptyAppState(): AppDatabaseState {
  return {
    version: 2,
    utilisateurs: [],
    preinscriptions: [],
    eleves: [],
    classes: [],
    groupes: [],
    documents: [],
    demandes: [],
    historiqueClasses: [],
    journal: [],
    importSnapshots: [],
  };
}

class FirestoreDataService {
  private lastState: AppDatabaseState = emptyAppState();

  private stripDocMeta<T extends Record<string, unknown>>(docData: T): T {
    const { createdAt: _c, updatedAt: _u, ...rest } = docData;
    return rest as T;
  }

  private async upsertJournalEntry(
    utilisateurId: string,
    action: TypeActionJournal,
    details: string,
    extra?: Partial<JournalAction>
  ): Promise<void> {
    const id = crypto.randomUUID();
    const payload = stripUndefined({
      id,
      utilisateurId: clip(utilisateurId, 128) || 'systeme',
      action: clip(action, 60),
      date: new Date().toISOString(),
      details: clip(details, 1000) || action,
      importBatchId: extra?.importBatchId ? clip(extra.importBatchId, 128) : undefined,
      annule: extra?.annule,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await fsSetDoc('journal', id, payload);
  }

  async logAction(
    actorUserId: string,
    action: TypeActionJournal,
    details: string,
    extra?: Partial<JournalAction>
  ): Promise<void> {
    await this.upsertJournalEntry(actorUserId, action, details, extra);
  }

  async ensureUserProfile(
    firebaseUser: FirebaseUser,
    options?: { inviteToken?: string; nom?: string; prenom?: string }
  ): Promise<Utilisateur | null> {
    const uid = firebaseUser.uid;
    const email = normalizeEmail(firebaseUser.email);
    const displayName = (firebaseUser.displayName ?? '').trim();
    const parts = displayName.split(/\s+/).filter(Boolean);
    const defaultPrenom = clip(options?.prenom || parts[0] || email.split('@')[0] || 'Utilisateur', 100);
    const defaultNom = clip(options?.nom || parts.slice(1).join(' ') || 'LPO Jules Verne', 100);
    const detectedMode: ModeAuthentification = firebaseUser.providerData?.some(
      (p) => p.providerId === 'google.com'
    )
      ? 'google'
      : 'local';

    const existing = await fsGetDoc<Utilisateur>('utilisateurs', uid);
    if (existing) {
      const clean = this.stripDocMeta(existing as unknown as Record<string, unknown>) as unknown as Utilisateur;
      if (clean.role === 'eleve' && clean.eleveId && clean.statut === 'actif') {
        await this.claimEleveOwnershipIfNeeded(clean.eleveId, uid, email);
      }
      return clean;
    }

    const inviteToken = (options?.inviteToken ?? '').trim();
    const inv = inviteToken ? await fsGetDoc<Invitation>('invitations', inviteToken).catch(() => null) : null;
    const validInvite = inv && normalizeEmail(inv.email) === email ? inv : null;

    if (!firebaseUser.emailVerified && !validInvite) {
      return null;
    }

    const isBootstrappedAdmin = firebaseUser.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const preKey = email ? emailToPreinscriptionId(email) : '';
    const pre =
      !isBootstrappedAdmin && !validInvite && firebaseUser.emailVerified && preKey
        ? await fsGetDoc<Preinscription>('preinscriptions', preKey)
        : null;

    let role: RoleUtilisateur = 'eleve';
    let statut: 'actif' | 'inactif' = 'inactif';
    let nom = defaultNom;
    let prenom = defaultPrenom;
    let eleveId: string | undefined;
    let classeIdsGerees: string[] | undefined;

    if (isBootstrappedAdmin) {
      role = 'admin';
      statut = 'actif';
    } else if (validInvite) {
      role = validInvite.role;
      statut = 'actif';
      if (validInvite.nom && !options?.nom) nom = clip(validInvite.nom, 100);
      if (validInvite.prenom && !options?.prenom) prenom = clip(validInvite.prenom, 100);
      if (validInvite.eleveId) eleveId = clip(validInvite.eleveId, 128);
      if (Array.isArray(validInvite.classeIdsGerees)) {
        classeIdsGerees = validInvite.classeIdsGerees.slice(0, 30);
      }
    } else if (pre && normalizeEmail(pre.email) === email) {
      role = pre.role;
      statut = 'actif';
      if (pre.nom) nom = clip(pre.nom, 100);
      if (pre.prenom) prenom = clip(pre.prenom, 100);
      if (pre.eleveId) eleveId = clip(pre.eleveId, 128);
      if (Array.isArray(pre.classeIdsGerees)) classeIdsGerees = pre.classeIdsGerees.slice(0, 30);
    }

    const identifiant = clip(
      `${normalizeText(prenom).replace(/[^a-z0-9]/g, '')}.${normalizeText(nom).replace(/[^a-z0-9]/g, '')}` ||
        email.split('@')[0] ||
        uid.slice(0, 12),
      100
    );

    const newUserDoc = stripUndefined({
      id: uid,
      uid,
      identifiant,
      role,
      nom,
      prenom,
      email: clip(email, 200),
      statut,
      modeAuthentification: detectedMode,
      classeIdsGerees,
      eleveId,
      inviteToken: validInvite ? inviteToken : undefined,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await fsSetDoc('utilisateurs', uid, newUserDoc);

    if (role === 'eleve' && eleveId && statut === 'actif') {
      await this.claimEleveOwnershipIfNeeded(eleveId, uid, email);
    }

    if (validInvite) {
      await fsDeleteDoc('invitations', inviteToken).catch(() => {});
    }

    if (preKey && firebaseUser.emailVerified && (pre || validInvite)) {
      await fsDeleteDoc('preinscriptions', preKey).catch(() => {});
    }

    return {
      id: uid,
      uid,
      identifiant,
      role,
      nom,
      prenom,
      email: clip(email, 200),
      statut,
      modeAuthentification: detectedMode,
      classeIdsGerees,
      eleveId,
    };
  }

  private async claimEleveOwnershipIfNeeded(eleveId: string, uid: string, email: string): Promise<void> {
    const el = await fsGetDoc<Eleve>('eleves', eleveId).catch(() => null);
    if (!el) return;

    if (el.ownerUid !== uid || el.utilisateurId !== uid) {
      try {
        await fsUpdateDoc('eleves', eleveId, {
          ownerUid: uid,
          utilisateurId: uid,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ne pas bloquer la connexion si un ancien dossier élève ne peut pas être migré automatiquement
      }
    }

    // Mettre à jour ownerUid sur les documents/demandes/historique/fichiers liés si nécessaire
    const collectionsToClaim = ['documents', 'demandes', 'historiqueClasses', 'fichiers'] as const;
    for (const colName of collectionsToClaim) {
      try {
        const items = await fsGetDocs<{ id: string; ownerUid?: string; ownerEmail?: string }>(
          query(collection(db, colName), where('eleveId', '==', eleveId), limit(100)),
          colName
        );
        for (const item of items) {
          if (item.ownerUid !== uid && (!item.ownerEmail || normalizeEmail(item.ownerEmail) === normalizeEmail(email))) {
            await fsUpdateDoc(colName, item.id, {
              ownerUid: uid,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
        }
      } catch {
        // Ignorer les erreurs non critiques de synchronisation ownerUid
      }
    }
  }

  async loadForUser(currentUser: Utilisateur): Promise<AppDatabaseState> {
    if (currentUser.statut !== 'actif') {
      const empty = emptyAppState();
      this.lastState = empty;
      return empty;
    }

    const uid = currentUser.uid || currentUser.id;

    if (currentUser.role === 'eleve') {
      const [classesRaw, groupesRaw] = await Promise.all([
        fsGetDocs<Classe>(query(collection(db, 'classes'), limit(200)), 'classes'),
        fsGetDocs<Groupe>(query(collection(db, 'groupes'), limit(500)), 'groupes'),
      ]);

      let elevesRaw: Eleve[] = [];
      if (currentUser.eleveId) {
        const directEleve = await fsGetDoc<Eleve>('eleves', currentUser.eleveId).catch(() => null);
        if (directEleve) elevesRaw = [directEleve];
      }
      if (elevesRaw.length === 0) {
        elevesRaw = await fsGetDocs<Eleve>(
          query(collection(db, 'eleves'), where('ownerUid', '==', uid), limit(10)),
          'eleves'
        );
      }
      if (elevesRaw.length === 0 && currentUser.email) {
        elevesRaw = await fsGetDocs<Eleve>(
          query(collection(db, 'eleves'), where('ownerEmail', '==', normalizeEmail(currentUser.email)), limit(10)),
          'eleves'
        ).catch(() => []);
      }

      const targetEleve = elevesRaw[0];
      let docsRaw: DocumentRecherche[] = [];
      let demsRaw: DemandeStage[] = [];
      let histRaw: HistoriqueClasse[] = [];
      const utilisateurs: Utilisateur[] = [currentUser];

      if (targetEleve) {
        const childConstraint = currentUser.eleveId
          ? where('eleveId', '==', currentUser.eleveId)
          : targetEleve.ownerUid === uid
          ? where('ownerUid', '==', uid)
          : where('ownerEmail', '==', normalizeEmail(currentUser.email));
        const targetClasse = classesRaw.find((c) => c.id === targetEleve.classeId);
        const targetGroupes = groupesRaw.filter((g) => targetEleve.groupeIds.includes(g.id));
        const resolvedReferentId =
          targetEleve.professeurReferentId?.trim() ||
          targetGroupes.find((g) => Boolean(g.professeurReferentId?.trim()))?.professeurReferentId?.trim() ||
          targetClasse?.professeurReferentId?.trim() ||
          '';
        const [d, dem, h, referent] = await Promise.all([
          fsGetDocs<DocumentRecherche>(
            query(collection(db, 'documents'), childConstraint, limit(50)),
            'documents'
          ),
          fsGetDocs<DemandeStage>(
            query(collection(db, 'demandes'), childConstraint, limit(100)),
            'demandes'
          ),
          fsGetDocs<HistoriqueClasse>(
            query(collection(db, 'historiqueClasses'), childConstraint, limit(50)),
            'historiqueClasses'
          ),
          resolvedReferentId
            ? fsGetDoc<Utilisateur>('utilisateurs', resolvedReferentId).catch(() => null)
            : Promise.resolve(null),
        ]);
        docsRaw = d;
        demsRaw = dem;
        histRaw = h;
        if (referent && referent.id !== currentUser.id) {
          utilisateurs.push(this.stripDocMeta(referent as unknown as Record<string, unknown>) as unknown as Utilisateur);
        }
      }

      const state: AppDatabaseState = {
        version: 2,
        utilisateurs,
        preinscriptions: [],
        eleves: elevesRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Eleve),
        classes: classesRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Classe),
        groupes: groupesRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Groupe),
        documents: docsRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as DocumentRecherche),
        demandes: demsRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as DemandeStage),
        historiqueClasses: histRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as HistoriqueClasse),
        journal: [],
        importSnapshots: [],
      };
      this.lastState = state;
      return state;
    }

    // Professeur / Coordinateur / Administrateur
    const [
      utilisateursRaw,
      preinscriptionsRaw,
      classesRaw,
      groupesRaw,
      elevesRaw,
      docsRaw,
      demsRaw,
      histRaw,
      journalRaw,
      paramDoc,
    ] = await Promise.all([
      fsGetDocs<Utilisateur>(query(collection(db, 'utilisateurs'), limit(500)), 'utilisateurs'),
      fsGetDocs<Preinscription>(query(collection(db, 'preinscriptions'), limit(500)), 'preinscriptions'),
      fsGetDocs<Classe>(query(collection(db, 'classes'), limit(200)), 'classes'),
      fsGetDocs<Groupe>(query(collection(db, 'groupes'), limit(500)), 'groupes'),
      fsGetDocs<Eleve>(query(collection(db, 'eleves'), limit(500)), 'eleves'),
      fsGetDocs<DocumentRecherche>(query(collection(db, 'documents'), limit(1500)), 'documents'),
      fsGetDocs<DemandeStage>(query(collection(db, 'demandes'), limit(1500)), 'demandes'),
      fsGetDocs<HistoriqueClasse>(query(collection(db, 'historiqueClasses'), limit(500)), 'historiqueClasses'),
      fsGetDocs<JournalAction>(query(collection(db, 'journal'), orderBy('date', 'desc'), limit(300)), 'journal'),
      fsGetDoc<{ id: string; importMapping?: ImportMappingPronote; importSnapshots?: ImportBatchSnapshot[] }>(
        'parametres',
        'config'
      ),
    ]);

    const state: AppDatabaseState = {
      version: 2,
      utilisateurs: utilisateursRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Utilisateur),
      preinscriptions: preinscriptionsRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Preinscription),
      eleves: elevesRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Eleve),
      classes: classesRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Classe),
      groupes: groupesRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as Groupe),
      documents: docsRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as DocumentRecherche),
      demandes: demsRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as DemandeStage),
      historiqueClasses: histRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as HistoriqueClasse),
      journal: journalRaw.map((x) => this.stripDocMeta(x as unknown as Record<string, unknown>) as unknown as JournalAction),
      importMapping: paramDoc?.importMapping,
      importSnapshots: paramDoc?.importSnapshots ?? [],
    };
    this.lastState = state;
    return state;
  }

  getCachedState(): AppDatabaseState {
    return this.lastState;
  }

  private async upsertElevePreinscriptionOrLink(
    eleveId: string,
    emailInput: string,
    nom: string,
    prenom: string
  ): Promise<{ ownerUid: string; linkedUserId?: string }> {
    const email = normalizeEmail(emailInput);
    if (!email) return { ownerUid: '' };

    // Vérifier si un utilisateur Google existe déjà avec cet email (ex: élève déjà connecté en attente d'activation)
    const matchingExisting = this.lastState.utilisateurs.find(
      (u) => normalizeEmail(u.email) === email && Boolean(u.uid)
    );
    if (matchingExisting && matchingExisting.uid) {
      await fsUpdateDoc('utilisateurs', matchingExisting.id, {
        role: 'eleve',
        statut: 'actif',
        nom: clip(nom, 100) || matchingExisting.nom,
        prenom: clip(prenom, 100) || matchingExisting.prenom,
        eleveId,
        updatedAt: serverTimestamp(),
      });
      return { ownerUid: matchingExisting.uid, linkedUserId: matchingExisting.id };
    }

    const preId = emailToPreinscriptionId(email);
    await fsUpsertDoc('preinscriptions', preId, {
      id: preId,
      email: clip(email, 200),
      role: 'eleve',
      nom: clip(nom, 100),
      prenom: clip(prenom, 100),
      eleveId,
    });
    return { ownerUid: '' };
  }

  async createEleve(
    payload: {
      nom: string;
      prenom: string;
      email?: string;
      classeId: string;
      groupeIds: string[];
      identifiantPronote: string;
      dateNaissance: string;
      projetProfessionnel: string;
      professeurReferentId: string;
      dateDebutStage?: string;
    },
    actorUserId: string
  ): Promise<Eleve> {
    const cls = await fsGetDoc<Classe>('classes', payload.classeId);
    if (!cls) {
      throw new Error('La classe sélectionnée n’existe pas.');
    }

    const eleveId = crypto.randomUUID();
    const nom = clip(payload.nom, 100);
    const prenom = clip(payload.prenom, 100);
    const email = clip(normalizeEmail(payload.email), 200);

    const { ownerUid, linkedUserId } = email
      ? await this.upsertElevePreinscriptionOrLink(eleveId, email, nom, prenom)
      : { ownerUid: '', linkedUserId: undefined };

    let utilisateurId = linkedUserId;
    if (!utilisateurId) {
      utilisateurId = crypto.randomUUID();
      const identifiant = buildIdentifiant(prenom, nom, this.lastState.utilisateurs);
      await fsSetDoc('utilisateurs', utilisateurId, {
        id: utilisateurId,
        identifiant,
        role: 'eleve',
        nom,
        prenom,
        email,
        statut: 'actif',
        modeAuthentification: 'google',
        eleveId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const pronote = clip(payload.identifiantPronote, 60) || `PRN-${Math.floor(1000 + Math.random() * 9000)}`;
    const customStageDate = clip(payload.dateDebutStage, 20);
    const newEleve: Eleve = {
      id: eleveId,
      utilisateurId,
      ownerUid,
      ownerEmail: email,
      classeId: payload.classeId,
      groupeIds: payload.groupeIds.slice(0, 20),
      identifiantPronote: pronote,
      dateNaissance: clip(payload.dateNaissance, 20),
      projetProfessionnel: clip(payload.projetProfessionnel, 300),
      professeurReferentId: clip(payload.professeurReferentId, 128),
      statut: 'actif',
      ...(customStageDate ? { dateDebutStage: customStageDate } : {}),
    };

    await fsSetDoc('eleves', eleveId, {
      ...newEleve,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const docTypes: TypeDocument[] = ['CV', 'Lettre de motivation', 'Document réponse'];
    for (const type of docTypes) {
      const docId = crypto.randomUUID();
      await fsSetDoc('documents', docId, {
        id: docId,
        eleveId,
        ownerUid,
        ownerEmail: email,
        type,
        statut: 'À produire',
        version: 0,
        nomFichier: '',
        commentaire: '',
        dateDepot: '',
        historiqueVersions: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await this.upsertJournalEntry(
      actorUserId,
      'GESTION_COMPTE',
      `Création de la fiche élève ${prenom} ${nom} (${pronote}).`
    );

    return newEleve;
  }

  async updateEleve(
    eleveId: string,
    patch: Partial<Eleve> & { nom?: string; prenom?: string; email?: string },
    actorUserId: string
  ): Promise<void> {
    const eleve = await fsGetDoc<Eleve>('eleves', eleveId);
    if (!eleve) throw new Error('Élève introuvable.');

    if (patch.classeId && patch.classeId !== eleve.classeId) {
      const cls = await fsGetDoc<Classe>('classes', patch.classeId);
      if (!cls) throw new Error('Classe cible introuvable.');
    }

    // Cas particulier : l'élève modifie uniquement son propre projet professionnel
    const currentUser =
      this.lastState.utilisateurs.find((u) => u.id === actorUserId) ??
      (await fsGetDoc<Utilisateur>('utilisateurs', actorUserId).catch(() => null));
    if (currentUser?.role === 'eleve') {
      await fsUpdateDoc('eleves', eleveId, {
        projetProfessionnel: clip(patch.projetProfessionnel ?? eleve.projetProfessionnel, 300),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const user = await fsGetDoc<Utilisateur>('utilisateurs', eleve.utilisateurId);
    const nextNom = patch.nom !== undefined ? clip(patch.nom, 100) : user?.nom ?? '';
    const nextPrenom = patch.prenom !== undefined ? clip(patch.prenom, 100) : user?.prenom ?? '';
    const nextEmail = patch.email !== undefined ? clip(normalizeEmail(patch.email), 200) : eleve.ownerEmail ?? user?.email ?? '';

    let nextOwnerUid = eleve.ownerUid ?? '';
    let nextUtilisateurId = eleve.utilisateurId;

    if (patch.email !== undefined && nextEmail && nextEmail !== normalizeEmail(eleve.ownerEmail)) {
      const linkRes = await this.upsertElevePreinscriptionOrLink(eleveId, nextEmail, nextNom, nextPrenom);
      if (linkRes.ownerUid) {
        nextOwnerUid = linkRes.ownerUid;
        if (linkRes.linkedUserId) nextUtilisateurId = linkRes.linkedUserId;
      }

      // Propager ownerEmail / ownerUid aux documents et demandes de l'élève
      for (const colName of ['documents', 'demandes', 'historiqueClasses', 'fichiers'] as const) {
        const items = await fsGetDocs<{ id: string }>(
          query(collection(db, colName), where('eleveId', '==', eleveId), limit(100)),
          colName
        );
        for (const item of items) {
          await fsUpdateDoc(colName, item.id, {
            ownerEmail: nextEmail,
            ownerUid: nextOwnerUid,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    if (user && (patch.nom !== undefined || patch.prenom !== undefined || patch.email !== undefined)) {
      await fsUpdateDoc('utilisateurs', user.id, {
        nom: nextNom || user.nom,
        prenom: nextPrenom || user.prenom,
        email: nextEmail,
        updatedAt: serverTimestamp(),
      });
    }

    const eleveUpdatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.email !== undefined) {
      if (nextUtilisateurId) eleveUpdatePayload.utilisateurId = nextUtilisateurId;
      eleveUpdatePayload.ownerUid = nextOwnerUid;
      eleveUpdatePayload.ownerEmail = nextEmail;
    }
    if (patch.groupeIds !== undefined) {
      eleveUpdatePayload.groupeIds = patch.groupeIds.slice(0, 20);
    }
    if (patch.identifiantPronote !== undefined) {
      eleveUpdatePayload.identifiantPronote = clip(patch.identifiantPronote, 60);
    }
    if (patch.dateNaissance !== undefined) {
      eleveUpdatePayload.dateNaissance = clip(patch.dateNaissance, 20);
    }
    if (patch.dateDebutStage !== undefined) {
      eleveUpdatePayload.dateDebutStage = clip(patch.dateDebutStage, 20);
    }
    if (patch.projetProfessionnel !== undefined) {
      eleveUpdatePayload.projetProfessionnel = clip(patch.projetProfessionnel, 300);
    }
    if (patch.professeurReferentId !== undefined) {
      eleveUpdatePayload.professeurReferentId = clip(patch.professeurReferentId, 128);
    }

    await fsUpdateDoc('eleves', eleveId, eleveUpdatePayload);

    const stageDateUpdatedOnly =
      patch.dateDebutStage !== undefined &&
      patch.nom === undefined &&
      patch.prenom === undefined &&
      patch.email === undefined &&
      patch.projetProfessionnel === undefined &&
      patch.professeurReferentId === undefined;

    const referentUpdatedOnly =
      patch.professeurReferentId !== undefined &&
      patch.nom === undefined &&
      patch.prenom === undefined &&
      patch.email === undefined &&
      patch.projetProfessionnel === undefined &&
      patch.dateDebutStage === undefined;

    let journalMsg = `Mise à jour de la fiche de ${nextPrenom} ${nextNom || eleveId}.`;
    if (stageDateUpdatedOnly) {
      journalMsg = patch.dateDebutStage?.trim()
        ? `Modification de la date de début de stage de ${nextPrenom} ${nextNom || eleveId} (${clip(patch.dateDebutStage, 20)}).`
        : `Réinitialisation de la date de début de stage de ${nextPrenom} ${nextNom || eleveId} (héritage groupe/classe).`;
    } else if (referentUpdatedOnly) {
      const refId = clip(patch.professeurReferentId, 128);
      const refUser = refId ? this.lastState.utilisateurs.find((u) => u.id === refId) : undefined;
      journalMsg = refId
        ? `Attribution du professeur référent ${refUser ? `${refUser.prenom} ${refUser.nom}` : refId} pour ${nextPrenom} ${nextNom || eleveId}.`
        : `Réinitialisation du professeur référent de ${nextPrenom} ${nextNom || eleveId} (héritage groupe/classe).`;
    }

    await this.upsertJournalEntry(actorUserId, 'GESTION_COMPTE', journalMsg);
  }

  async archiveEleve(eleveId: string, actorUserId: string): Promise<void> {
    const eleve = await fsGetDoc<Eleve>('eleves', eleveId);
    if (!eleve) throw new Error('Élève introuvable.');

    const today = new Date().toISOString().slice(0, 10);
    await fsUpdateDoc('eleves', eleveId, {
      statut: 'archive',
      dateArchivage: today,
      updatedAt: serverTimestamp(),
    });

    const user = await fsGetDoc<Utilisateur>('utilisateurs', eleve.utilisateurId);
    if (user) {
      await fsUpdateDoc('utilisateurs', user.id, {
        statut: 'inactif',
        updatedAt: serverTimestamp(),
      });
    }

    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Archivage logique de l’élève ${user?.prenom ?? ''} ${user?.nom ?? eleveId} (documents et historique conservés).`
    );
  }

  async restoreEleve(eleveId: string, actorUserId: string): Promise<void> {
    const eleve = await fsGetDoc<Eleve>('eleves', eleveId);
    if (!eleve) throw new Error('Élève introuvable.');

    await fsUpdateDoc('eleves', eleveId, {
      statut: 'actif',
      dateArchivage: '',
      updatedAt: serverTimestamp(),
    });

    const user = await fsGetDoc<Utilisateur>('utilisateurs', eleve.utilisateurId);
    if (user) {
      await fsUpdateDoc('utilisateurs', user.id, {
        statut: 'actif',
        updatedAt: serverTimestamp(),
      });
    }

    await this.upsertJournalEntry(
      actorUserId,
      'GESTION_COMPTE',
      `Restauration du dossier élève ${user?.prenom ?? ''} ${user?.nom ?? eleveId}.`
    );
  }

  async changeEleveClasse(
    payload: {
      eleveId: string;
      nouvelleClasseId: string;
      dateEffet: string;
      nouveauxGroupeIds: string[];
      nouveauReferentId: string;
      commentaire?: string;
    },
    actorUserId: string
  ): Promise<void> {
    const [eleve, newClass] = await Promise.all([
      fsGetDoc<Eleve>('eleves', payload.eleveId),
      fsGetDoc<Classe>('classes', payload.nouvelleClasseId),
    ]);
    if (!eleve) throw new Error('Élève introuvable.');
    if (!newClass) throw new Error('La classe cible n’existe pas.');

    const [oldClass, user, actor] = await Promise.all([
      fsGetDoc<Classe>('classes', eleve.classeId),
      fsGetDoc<Utilisateur>('utilisateurs', eleve.utilisateurId),
      fsGetDoc<Utilisateur>('utilisateurs', actorUserId),
    ]);

    const histId = crypto.randomUUID();
    await fsSetDoc('historiqueClasses', histId, {
      id: histId,
      eleveId: eleve.id,
      ownerUid: eleve.ownerUid ?? '',
      ownerEmail: eleve.ownerEmail ?? '',
      ancienneClasseId: eleve.classeId,
      nouvelleClasseId: payload.nouvelleClasseId,
      dateEffet: clip(payload.dateEffet, 20),
      auteur: clip(actor ? `${actor.prenom} ${actor.nom}` : 'Système', 160),
      commentaire: payload.commentaire ? clip(payload.commentaire, 500) : undefined,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await fsUpdateDoc('eleves', eleve.id, {
      classeId: payload.nouvelleClasseId,
      groupeIds: payload.nouveauxGroupeIds.slice(0, 20),
      professeurReferentId: clip(payload.nouveauReferentId, 128),
      updatedAt: serverTimestamp(),
    });

    await this.upsertJournalEntry(
      actorUserId,
      'CHANGEMENT_CLASSE',
      `Changement de classe pour ${user?.prenom ?? ''} ${user?.nom ?? ''} : ${oldClass?.nom ?? '—'} → ${newClass.nom} (effet le ${payload.dateEffet}). Documents et demandes conservés.`
    );
  }

  async createClasse(payload: Omit<Classe, 'id'>, actorUserId: string): Promise<Classe> {
    const id = crypto.randomUUID();
    const refId = clip(payload.professeurReferentId, 128);
    const created: Classe = {
      id,
      nom: clip(payload.nom, 80),
      niveau: payload.niveau,
      anneeScolaire: clip(payload.anneeScolaire, 20) || '2026-2027',
      dateDebutStage: clip(payload.dateDebutStage, 20),
      ...(refId ? { professeurReferentId: refId } : {}),
    };
    await fsSetDoc('classes', id, {
      ...created,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await this.upsertJournalEntry(actorUserId, 'GESTION_CLASSE', `Création de la classe ${created.nom} (${created.niveau}).`);
    return created;
  }

  async updateClasse(
    classeId: string,
    patch: Partial<Classe> & { applyToEleves?: boolean },
    actorUserId: string
  ): Promise<void> {
    const cls = await fsGetDoc<Classe>('classes', classeId);
    if (!cls) throw new Error('Classe introuvable.');
    const nextNom = patch.nom !== undefined ? clip(patch.nom, 80) : cls.nom;
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.nom !== undefined) updatePayload.nom = nextNom;
    if (patch.niveau !== undefined) updatePayload.niveau = patch.niveau;
    if (patch.anneeScolaire !== undefined) updatePayload.anneeScolaire = clip(patch.anneeScolaire, 20);
    if (patch.dateDebutStage !== undefined) updatePayload.dateDebutStage = clip(patch.dateDebutStage, 20);
    if (patch.professeurReferentId !== undefined) {
      updatePayload.professeurReferentId = clip(patch.professeurReferentId, 128);
    }
    await fsUpdateDoc('classes', classeId, updatePayload);

    let updatedElevesCount = 0;
    if (patch.applyToEleves && patch.professeurReferentId !== undefined) {
      const nextRefId = clip(patch.professeurReferentId, 128);
      const elevesDansClasse = await fsGetDocs<Eleve>(
        query(collection(db, 'eleves'), where('classeId', '==', classeId), limit(1000)),
        'eleves'
      );
      const CHUNK = 400;
      for (let i = 0; i < elevesDansClasse.length; i += CHUNK) {
        const slice = elevesDansClasse.slice(i, i + CHUNK);
        const batch = writeBatch(db);
        for (const el of slice) {
          batch.update(doc(db, 'eleves', el.id), {
            professeurReferentId: nextRefId,
            updatedAt: serverTimestamp(),
          });
        }
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `classes/${classeId}/applyReferent`);
        }
      }
      updatedElevesCount = elevesDansClasse.length;
    }

    const onlyDateChanged =
      patch.dateDebutStage !== undefined &&
      patch.nom === undefined &&
      patch.niveau === undefined &&
      patch.anneeScolaire === undefined &&
      patch.professeurReferentId === undefined;

    const onlyReferentChanged =
      patch.professeurReferentId !== undefined &&
      patch.nom === undefined &&
      patch.niveau === undefined &&
      patch.anneeScolaire === undefined &&
      patch.dateDebutStage === undefined;

    let journalMsg = `Modification de la classe ${nextNom}.`;
    if (onlyDateChanged) {
      journalMsg = `Modification de la date de début de stage de la classe ${nextNom} (${clip(patch.dateDebutStage, 20) || 'non définie'}).`;
    } else if (onlyReferentChanged) {
      const nextRefId = clip(patch.professeurReferentId, 128);
      const refUser = nextRefId ? this.lastState.utilisateurs.find((u) => u.id === nextRefId) : undefined;
      journalMsg = nextRefId
        ? `Modification du professeur référent de la classe ${nextNom} → ${refUser ? `${refUser.prenom} ${refUser.nom}` : nextRefId}${updatedElevesCount > 0 ? ` (appliqué à ${updatedElevesCount} élève(s))` : ''}.`
        : `Suppression du professeur référent de la classe ${nextNom}${updatedElevesCount > 0 ? ` (appliqué à ${updatedElevesCount} élève(s))` : ''}.`;
    }

    await this.upsertJournalEntry(actorUserId, 'GESTION_CLASSE', journalMsg);
  }

  async deleteClasse(classeId: string, actorUserId: string): Promise<void> {
    const elevesDansClasse = await fsGetDocs<Eleve>(
      query(collection(db, 'eleves'), where('classeId', '==', classeId), limit(5)),
      'eleves'
    );
    const actifs = elevesDansClasse.filter((e) => e.statut === 'actif');
    if (actifs.length > 0) {
      throw new Error(
        `Impossible de supprimer cette classe : au moins ${actifs.length} élève(s) actif(s) y sont encore rattachés. Veuillez d’abord les déplacer vers une autre classe.`
      );
    }
    if (elevesDansClasse.length > 0) {
      throw new Error(
        `Cette classe est liée à des dossiers d’élèves archivés. Déplacez ces dossiers avant suppression.`
      );
    }

    const cls = await fsGetDoc<Classe>('classes', classeId);
    const grps = await fsGetDocs<Groupe>(
      query(collection(db, 'groupes'), where('classeId', '==', classeId), limit(100)),
      'groupes'
    );
    for (const g of grps) {
      await fsDeleteDoc('groupes', g.id);
    }
    await fsDeleteDoc('classes', classeId);
    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Suppression de la classe vide ${cls?.nom ?? classeId}.`
    );
  }

  private async batchDeleteTargets(
    targets: Array<{ col: string; id: string }>,
    contextPath: string
  ): Promise<void> {
    if (targets.length === 0) return;
    const unique = new Map<string, { col: string; id: string }>();
    for (const t of targets) {
      if (t.col && t.id) unique.set(`${t.col}/${t.id}`, t);
    }
    const list = Array.from(unique.values());
    const CHUNK = 400;
    for (let i = 0; i < list.length; i += CHUNK) {
      const slice = list.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const item of slice) {
        batch.delete(doc(db, item.col, item.id));
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, contextPath);
      }
    }
  }

  private async collectEleveCascadeTargets(
    eleve: Eleve,
    actorUserId: string
  ): Promise<Array<{ col: string; id: string }>> {
    const targets: Array<{ col: string; id: string }> = [{ col: 'eleves', id: eleve.id }];

    const [docs, fichiers, demandes, historiques] = await Promise.all([
      fsGetDocs<{ id: string }>(
        query(collection(db, 'documents'), where('eleveId', '==', eleve.id), limit(100)),
        'documents'
      ),
      fsGetDocs<{ id: string }>(
        query(collection(db, 'fichiers'), where('eleveId', '==', eleve.id), limit(100)),
        'fichiers'
      ),
      fsGetDocs<{ id: string }>(
        query(collection(db, 'demandes'), where('eleveId', '==', eleve.id), limit(200)),
        'demandes'
      ),
      fsGetDocs<{ id: string }>(
        query(collection(db, 'historiqueClasses'), where('eleveId', '==', eleve.id), limit(100)),
        'historiqueClasses'
      ),
    ]);

    for (const d of docs) targets.push({ col: 'documents', id: d.id });
    for (const f of fichiers) targets.push({ col: 'fichiers', id: f.id });
    for (const dem of demandes) targets.push({ col: 'demandes', id: dem.id });
    for (const h of historiques) targets.push({ col: 'historiqueClasses', id: h.id });

    if (eleve.utilisateurId && eleve.utilisateurId !== actorUserId) {
      const usr = await fsGetDoc<Utilisateur>('utilisateurs', eleve.utilisateurId);
      if (usr && usr.role === 'eleve') {
        targets.push({ col: 'utilisateurs', id: usr.id });
      }
    }

    if (eleve.ownerUid && eleve.ownerUid !== actorUserId && eleve.ownerUid !== eleve.utilisateurId) {
      const ownerUsr = await fsGetDoc<Utilisateur>('utilisateurs', eleve.ownerUid);
      if (ownerUsr && ownerUsr.role === 'eleve') {
        targets.push({ col: 'utilisateurs', id: ownerUsr.id });
      }
    }

    if (eleve.ownerEmail) {
      const preId = emailToPreinscriptionId(eleve.ownerEmail);
      const pre = await fsGetDoc<Preinscription>('preinscriptions', preId);
      if (pre && pre.role === 'eleve') {
        targets.push({ col: 'preinscriptions', id: pre.id });
        if (pre.inviteToken) {
          targets.push({ col: 'invitations', id: pre.inviteToken });
        }
      }
    }

    return targets;
  }

  async deleteElevePermanently(eleveId: string, actorUserId: string): Promise<void> {
    const eleve = await fsGetDoc<Eleve>('eleves', eleveId);
    if (!eleve) throw new Error('Dossier élève introuvable.');

    const usr = eleve.utilisateurId ? await fsGetDoc<Utilisateur>('utilisateurs', eleve.utilisateurId) : null;
    const targets = await this.collectEleveCascadeTargets(eleve, actorUserId);
    await this.batchDeleteTargets(targets, `eleves/${eleveId}`);

    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Suppression définitive du dossier élève ${usr ? `${usr.prenom} ${usr.nom}` : eleveId} (documents, demandes et historique inclus).`
    );
  }

  async deleteClasseWithData(
    classeId: string,
    actorUserId: string
  ): Promise<{ deletedEleves: number; deletedGroupes: number }> {
    const cls = await fsGetDoc<Classe>('classes', classeId);
    if (!cls) throw new Error('Classe introuvable.');

    const [grps, elevesDansClasse] = await Promise.all([
      fsGetDocs<Groupe>(query(collection(db, 'groupes'), where('classeId', '==', classeId), limit(500)), 'groupes'),
      fsGetDocs<Eleve>(query(collection(db, 'eleves'), where('classeId', '==', classeId), limit(1000)), 'eleves'),
    ]);

    const targets: Array<{ col: string; id: string }> = [{ col: 'classes', id: classeId }];
    for (const g of grps) targets.push({ col: 'groupes', id: g.id });

    const cascadeLists = await Promise.all(
      elevesDansClasse.map((el) => this.collectEleveCascadeTargets(el, actorUserId))
    );
    for (const list of cascadeLists) {
      targets.push(...list);
    }

    await this.batchDeleteTargets(targets, `classes/${classeId}`);

    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Suppression définitive de la classe ${cls.nom} (${grps.length} groupe(s), ${elevesDansClasse.length} élève(s) et leurs données).`
    );

    return {
      deletedEleves: elevesDansClasse.length,
      deletedGroupes: grps.length,
    };
  }

  async deleteArchivedEleves(actorUserId: string): Promise<number> {
    const archived = await fsGetDocs<Eleve>(
      query(collection(db, 'eleves'), where('statut', '==', 'archive'), limit(2000)),
      'eleves'
    );
    if (archived.length === 0) return 0;

    const cascadeLists = await Promise.all(archived.map((el) => this.collectEleveCascadeTargets(el, actorUserId)));
    const targets = cascadeLists.flat();
    await this.batchDeleteTargets(targets, 'eleves/archives');

    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Suppression définitive de ${archived.length} dossier(s) élève(s) archivé(s) et de leurs données associées.`
    );

    return archived.length;
  }

  async deleteAllElevesAndData(actorUserId: string): Promise<number> {
    const [eleves, docs, fichiers, demandes, historiques, eleveUsers, elevePres, eleveInvs] = await Promise.all([
      fsGetDocs<{ id: string }>(query(collection(db, 'eleves'), limit(2000)), 'eleves'),
      fsGetDocs<{ id: string }>(query(collection(db, 'documents'), limit(2000)), 'documents'),
      fsGetDocs<{ id: string }>(query(collection(db, 'fichiers'), limit(2000)), 'fichiers'),
      fsGetDocs<{ id: string }>(query(collection(db, 'demandes'), limit(2000)), 'demandes'),
      fsGetDocs<{ id: string }>(query(collection(db, 'historiqueClasses'), limit(2000)), 'historiqueClasses'),
      fsGetDocs<Utilisateur>(
        query(collection(db, 'utilisateurs'), where('role', '==', 'eleve'), limit(2000)),
        'utilisateurs'
      ),
      fsGetDocs<Preinscription>(
        query(collection(db, 'preinscriptions'), where('role', '==', 'eleve'), limit(2000)),
        'preinscriptions'
      ),
      fsGetDocs<Invitation>(
        query(collection(db, 'invitations'), where('role', '==', 'eleve'), limit(2000)),
        'invitations'
      ),
    ]);

    const targets: Array<{ col: string; id: string }> = [
      ...docs.map((d) => ({ col: 'documents', id: d.id })),
      ...fichiers.map((f) => ({ col: 'fichiers', id: f.id })),
      ...demandes.map((d) => ({ col: 'demandes', id: d.id })),
      ...historiques.map((h) => ({ col: 'historiqueClasses', id: h.id })),
      ...eleves.map((e) => ({ col: 'eleves', id: e.id })),
      ...eleveUsers.filter((u) => u.id !== actorUserId).map((u) => ({ col: 'utilisateurs', id: u.id })),
      ...elevePres.map((p) => ({ col: 'preinscriptions', id: p.id })),
      ...eleveInvs.map((inv) => ({ col: 'invitations', id: inv.id })),
    ];

    await this.batchDeleteTargets(targets, 'eleves/purgeAll');

    const paramDoc = await fsGetDoc<{ id: string; importSnapshots?: ImportBatchSnapshot[] }>('parametres', 'config');
    if (paramDoc && (paramDoc.importSnapshots?.length ?? 0) > 0) {
      await fsUpdateDoc('parametres', 'config', {
        importSnapshots: [],
        updatedAt: serverTimestamp(),
      });
    }

    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Purge complète des données élèves (${eleves.length} élève(s), ${docs.length} document(s), ${demandes.length} demande(s)).`
    );

    return eleves.length;
  }

  async deleteAllClassesAndGroupes(
    actorUserId: string
  ): Promise<{ deletedClasses: number; deletedGroupes: number; deletedEleves: number }> {
    const deletedEleves = await this.deleteAllElevesAndData(actorUserId);
    const [classes, groupes] = await Promise.all([
      fsGetDocs<{ id: string }>(query(collection(db, 'classes'), limit(2000)), 'classes'),
      fsGetDocs<{ id: string }>(query(collection(db, 'groupes'), limit(2000)), 'groupes'),
    ]);

    const targets: Array<{ col: string; id: string }> = [
      ...groupes.map((g) => ({ col: 'groupes', id: g.id })),
      ...classes.map((c) => ({ col: 'classes', id: c.id })),
    ];

    await this.batchDeleteTargets(targets, 'classes/purgeAll');

    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Purge complète des classes (${classes.length} classe(s), ${groupes.length} groupe(s), ${deletedEleves} élève(s)).`
    );

    return {
      deletedClasses: classes.length,
      deletedGroupes: groupes.length,
      deletedEleves,
    };
  }

  async purgeArchivesAndHistories(
    actorUserId: string
  ): Promise<{ deletedArchivedEleves: number; deletedHistoriques: number; clearedSnapshots: number }> {
    const deletedArchivedEleves = await this.deleteArchivedEleves(actorUserId);
    const historiques = await fsGetDocs<{ id: string }>(
      query(collection(db, 'historiqueClasses'), limit(2000)),
      'historiqueClasses'
    );

    await this.batchDeleteTargets(
      historiques.map((h) => ({ col: 'historiqueClasses', id: h.id })),
      'historiqueClasses/purge'
    );

    const paramDoc = await fsGetDoc<{ id: string; importSnapshots?: ImportBatchSnapshot[] }>('parametres', 'config');
    const clearedSnapshots = paramDoc?.importSnapshots?.length ?? 0;
    if (paramDoc && clearedSnapshots > 0) {
      await fsUpdateDoc('parametres', 'config', {
        importSnapshots: [],
        updatedAt: serverTimestamp(),
      });
    }

    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Purge des archives : ${deletedArchivedEleves} élève(s) archivé(s), ${historiques.length} historique(s) de classes, ${clearedSnapshots} instantané(s) d’import.`
    );

    return {
      deletedArchivedEleves,
      deletedHistoriques: historiques.length,
      clearedSnapshots,
    };
  }

  async createGroupe(payload: Omit<Groupe, 'id'>, actorUserId: string): Promise<Groupe> {
    const cls = await fsGetDoc<Classe>('classes', payload.classeId);
    if (!cls) throw new Error('La classe parente du groupe n’existe pas.');

    const id = crypto.randomUUID();
    const dateStage = clip(payload.dateDebutStage, 20);
    const refId = clip(payload.professeurReferentId, 128);
    const created: Groupe = {
      id,
      nom: clip(payload.nom, 80),
      classeId: payload.classeId,
      ...(dateStage ? { dateDebutStage: dateStage } : {}),
      ...(refId ? { professeurReferentId: refId } : {}),
    };
    await fsSetDoc('groupes', id, {
      ...created,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await this.upsertJournalEntry(actorUserId, 'GESTION_CLASSE', `Création du groupe ${created.nom}.`);
    return created;
  }

  async updateGroupe(
    groupeId: string,
    patch: Partial<Groupe> & { applyToEleves?: boolean },
    actorUserId: string
  ): Promise<void> {
    const grp = await fsGetDoc<Groupe>('groupes', groupeId);
    if (!grp) throw new Error('Groupe introuvable.');
    if (patch.classeId !== undefined && patch.classeId !== grp.classeId) {
      const cls = await fsGetDoc<Classe>('classes', patch.classeId);
      if (!cls) throw new Error('La classe parente du groupe n’existe pas.');
    }
    const nextNom = patch.nom !== undefined ? clip(patch.nom, 80) : grp.nom;
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.nom !== undefined) updatePayload.nom = nextNom;
    if (patch.classeId !== undefined) updatePayload.classeId = patch.classeId;
    if (patch.dateDebutStage !== undefined) updatePayload.dateDebutStage = clip(patch.dateDebutStage, 20);
    if (patch.professeurReferentId !== undefined) {
      updatePayload.professeurReferentId = clip(patch.professeurReferentId, 128);
    }
    await fsUpdateDoc('groupes', groupeId, updatePayload);

    let updatedElevesCount = 0;
    if (patch.applyToEleves && patch.professeurReferentId !== undefined) {
      const nextRefId = clip(patch.professeurReferentId, 128);
      const elevesDansGroupe = await fsGetDocs<Eleve>(
        query(collection(db, 'eleves'), where('groupeIds', 'array-contains', groupeId), limit(1000)),
        'eleves'
      );
      const CHUNK = 400;
      for (let i = 0; i < elevesDansGroupe.length; i += CHUNK) {
        const slice = elevesDansGroupe.slice(i, i + CHUNK);
        const batch = writeBatch(db);
        for (const el of slice) {
          batch.update(doc(db, 'eleves', el.id), {
            professeurReferentId: nextRefId,
            updatedAt: serverTimestamp(),
          });
        }
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `groupes/${groupeId}/applyReferent`);
        }
      }
      updatedElevesCount = elevesDansGroupe.length;
    }

    const onlyDateChanged =
      patch.dateDebutStage !== undefined &&
      patch.nom === undefined &&
      patch.classeId === undefined &&
      patch.professeurReferentId === undefined;

    const onlyReferentChanged =
      patch.professeurReferentId !== undefined &&
      patch.nom === undefined &&
      patch.classeId === undefined &&
      patch.dateDebutStage === undefined;

    let journalMsg = `Modification du groupe ${nextNom}.`;
    if (onlyDateChanged) {
      journalMsg = patch.dateDebutStage?.trim()
        ? `Modification de la date de début de stage du groupe ${nextNom} (${clip(patch.dateDebutStage, 20)}).`
        : `Réinitialisation de la date de début de stage du groupe ${nextNom} (héritage de la classe).`;
    } else if (onlyReferentChanged) {
      const nextRefId = clip(patch.professeurReferentId, 128);
      const refUser = nextRefId ? this.lastState.utilisateurs.find((u) => u.id === nextRefId) : undefined;
      journalMsg = nextRefId
        ? `Modification du professeur référent du groupe ${nextNom} → ${refUser ? `${refUser.prenom} ${refUser.nom}` : nextRefId}${updatedElevesCount > 0 ? ` (appliqué à ${updatedElevesCount} élève(s))` : ''}.`
        : `Réinitialisation du professeur référent du groupe ${nextNom} (héritage de la classe)${updatedElevesCount > 0 ? ` (appliqué à ${updatedElevesCount} élève(s))` : ''}.`;
    }

    await this.upsertJournalEntry(actorUserId, 'GESTION_CLASSE', journalMsg);
  }

  async deleteGroupe(groupeId: string, actorUserId: string): Promise<void> {
    const grp = await fsGetDoc<Groupe>('groupes', groupeId);
    const elevesWithGroupe = await fsGetDocs<Eleve>(
      query(collection(db, 'eleves'), where('groupeIds', 'array-contains', groupeId), limit(200)),
      'eleves'
    );
    for (const el of elevesWithGroupe) {
      await fsUpdateDoc('eleves', el.id, {
        groupeIds: el.groupeIds.filter((id) => id !== groupeId),
        updatedAt: serverTimestamp(),
      });
    }
    await fsDeleteDoc('groupes', groupeId);
    await this.upsertJournalEntry(actorUserId, 'SUPPRESSION_ARCHIVAGE', `Suppression du groupe ${grp?.nom ?? groupeId}.`);
  }

  async createUtilisateur(payload: Omit<Utilisateur, 'id'>, actorUserId: string): Promise<Utilisateur> {
    const email = clip(normalizeEmail(payload.email), 200);
    const nom = clip(payload.nom, 100);
    const prenom = clip(payload.prenom, 100);
    if (!email || !email.includes('@')) {
      throw new Error('Une adresse email Google valide est obligatoire pour pré-inscrire ce compte.');
    }

    // Si l'utilisateur existe déjà (ex: connecté en attente d'activation), on met à jour directement
    const existing = this.lastState.utilisateurs.find((u) => normalizeEmail(u.email) === email);
    if (existing) {
      await fsUpdateDoc('utilisateurs', existing.id, {
        role: payload.role,
        nom,
        prenom,
        statut: 'actif',
        modeAuthentification: payload.modeAuthentification,
        classeIdsGerees: payload.classeIdsGerees?.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
      await this.upsertJournalEntry(
        actorUserId,
        'GESTION_COMPTE',
        `Activation et mise à jour du compte ${prenom} ${nom} (${payload.role}).`
      );
      return { ...existing, role: payload.role, nom, prenom, statut: 'actif' };
    }

    // Créer une préinscription par email : dès la connexion Google, l'utilisateur recevra ce rôle actif
    const preId = emailToPreinscriptionId(email);
    await fsUpsertDoc('preinscriptions', preId, {
      id: preId,
      email,
      role: payload.role,
      nom,
      prenom,
      classeIdsGerees: payload.classeIdsGerees?.slice(0, 30),
    });

    await this.upsertJournalEntry(
      actorUserId,
      'GESTION_COMPTE',
      `Pré-inscription du compte ${prenom} ${nom} (${email} · ${payload.role}).`
    );

    return {
      id: preId,
      identifiant: buildIdentifiant(prenom, nom, this.lastState.utilisateurs),
      role: payload.role,
      nom,
      prenom,
      email,
      statut: 'actif',
      modeAuthentification: payload.modeAuthentification,
      classeIdsGerees: payload.classeIdsGerees,
    };
  }

  async createAccountInviteLink(
    payload: {
      email: string;
      role: RoleUtilisateur;
      nom?: string;
      prenom?: string;
      eleveId?: string;
      classeIdsGerees?: string[];
      baseUrl?: string;
    },
    actorUserId: string
  ): Promise<{ token: string; url: string; preinscriptionId: string }> {
    const email = clip(normalizeEmail(payload.email), 200);
    if (!email || !email.includes('@')) {
      throw new Error('Une adresse email valide est nécessaire pour générer un lien de création de compte.');
    }

    const existingAuthUser = this.lastState.utilisateurs.find(
      (u) => normalizeEmail(u.email) === email && Boolean(u.uid)
    );
    if (existingAuthUser) {
      throw new Error(
        `Le compte ${email} a déjà été activé. L’utilisateur peut se connecter directement ou utiliser « Mot de passe oublié ? ».`
      );
    }

    const token = crypto.randomUUID();
    const preId = emailToPreinscriptionId(email);
    const nom = payload.nom ? clip(payload.nom, 100) : undefined;
    const prenom = payload.prenom ? clip(payload.prenom, 100) : undefined;
    const eleveId = payload.eleveId ? clip(payload.eleveId, 128) : undefined;
    const classeIdsGerees = payload.classeIdsGerees?.slice(0, 30);

    await fsSetDoc('invitations', token, {
      id: token,
      email,
      role: payload.role,
      nom,
      prenom,
      eleveId,
      classeIdsGerees,
      createdBy: clip(actorUserId, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await fsUpsertDoc('preinscriptions', preId, {
      id: preId,
      email,
      role: payload.role,
      nom,
      prenom,
      eleveId,
      classeIdsGerees,
      inviteToken: token,
      inviteSentAt: new Date().toISOString(),
    });

    const base = (payload.baseUrl || getPublicAppBaseUrl()).replace(/\/+$/, '');
    const url = `${base}/?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;

    await this.upsertJournalEntry(
      actorUserId,
      'ENVOI_LIEN_CONNEXION',
      `Génération d’un lien de création de compte pour ${prenom ?? ''} ${nom ?? ''} (${email} · ${payload.role}).`
    );

    return { token, url, preinscriptionId: preId };
  }

  async sendFirebaseEmailSignInLink(
    emailInput: string,
    continueUrl: string,
    actorUserId: string
  ): Promise<void> {
    const email = clip(normalizeEmail(emailInput), 200);
    if (!email || !email.includes('@')) {
      throw new Error('Adresse email invalide.');
    }
    await sendSignInLinkToEmail(auth, email, {
      url: continueUrl,
      handleCodeInApp: true,
    });
    await this.upsertJournalEntry(
      actorUserId,
      'ENVOI_LIEN_CONNEXION',
      `Envoi d’un lien de connexion Firebase par email à ${email}.`
    );
  }

  async deletePreinscription(preinscriptionId: string, actorUserId: string): Promise<void> {
    const pre = await fsGetDoc<Preinscription>('preinscriptions', preinscriptionId);
    if (pre?.inviteToken) {
      await fsDeleteDoc('invitations', pre.inviteToken).catch(() => {});
    }
    await fsDeleteDoc('preinscriptions', preinscriptionId);
    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Annulation de la pré-inscription pour ${pre?.email ?? preinscriptionId}.`
    );
  }

  async updateUtilisateur(userId: string, patch: Partial<Utilisateur>, actorUserId: string): Promise<void> {
    const u = await fsGetDoc<Utilisateur>('utilisateurs', userId);
    if (!u) throw new Error('Utilisateur introuvable.');

    const nextRole = patch.role ?? u.role;
    const nextStatut = patch.statut ?? u.statut;
    const nextMode = patch.modeAuthentification ?? u.modeAuthentification;

    await fsUpdateDoc('utilisateurs', userId, {
      role: nextRole,
      statut: nextStatut,
      modeAuthentification: nextMode,
      nom: patch.nom !== undefined ? clip(patch.nom, 100) : u.nom,
      prenom: patch.prenom !== undefined ? clip(patch.prenom, 100) : u.prenom,
      classeIdsGerees: patch.classeIdsGerees !== undefined ? patch.classeIdsGerees.slice(0, 30) : u.classeIdsGerees,
      eleveId: patch.eleveId !== undefined ? clip(patch.eleveId, 128) : u.eleveId,
      updatedAt: serverTimestamp(),
    });

    await this.upsertJournalEntry(
      actorUserId,
      'GESTION_COMPTE',
      `Modification du compte ${u.prenom} ${u.nom} (${nextRole}, ${nextStatut}).`
    );
  }

  async depositDocument(
    payload: {
      eleveId: string;
      type: TypeDocument;
      file: File;
    },
    actorUserId: string
  ): Promise<DocumentRecherche> {
    if (payload.file.size === 0) {
      throw new Error(`Le fichier « ${payload.file.name} » est vide.`);
    }
    if (payload.file.size > MAX_FILE_SIZE_BYTES) {
      throw new Error(
        `Le fichier « ${payload.file.name} » dépasse la taille maximale autorisée de 700 Ko. Veuillez compresser votre PDF ou document avant dépôt.`
      );
    }

    const eleve = await fsGetDoc<Eleve>('eleves', payload.eleveId);
    if (!eleve) {
      throw new Error('Impossible de déposer un document : l’élève rattaché est introuvable.');
    }

    const base64 = await fileToBase64(payload.file);
    const fileKey = crypto.randomUUID();
    const fileName = clip(payload.file.name, 255) || 'document';
    const mimeType = clip(payload.file.type || 'application/octet-stream', 120);
    const ownerUid = eleve.ownerUid || auth.currentUser?.uid || '';
    const ownerEmail = eleve.ownerEmail || normalizeEmail(auth.currentUser?.email) || '';

    await fsSetDoc('fichiers', fileKey, {
      id: fileKey,
      eleveId: eleve.id,
      ownerUid,
      ownerEmail,
      fileName,
      mimeType,
      size: payload.file.size,
      base64,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const existingDocs = await fsGetDocs<DocumentRecherche>(
      query(collection(db, 'documents'), where('eleveId', '==', eleve.id), limit(50)),
      'documents'
    );
    const existing = existingDocs.find((d) => d.type === payload.type);
    const today = new Date().toISOString().slice(0, 10);

    let resultDoc: DocumentRecherche;

    if (existing) {
      const nextVersion = (existing.version || 0) + 1;
      const nextVersions = [
        ...(existing.historiqueVersions ?? []),
        {
          version: nextVersion,
          nomFichier: fileName,
          fileKey,
          mimeType,
          taille: payload.file.size,
          dateDepot: today,
          statut: 'Déposé' as const,
        },
      ].slice(-50);

      await fsUpdateDoc('documents', existing.id, {
        statut: 'Déposé',
        version: nextVersion,
        nomFichier: fileName,
        fileKey,
        mimeType,
        taille: payload.file.size,
        dateDepot: today,
        historiqueVersions: nextVersions,
        ownerUid: ownerUid || existing.ownerUid || '',
        updatedAt: serverTimestamp(),
      });

      resultDoc = {
        ...existing,
        statut: 'Déposé',
        version: nextVersion,
        nomFichier: fileName,
        fileKey,
        mimeType,
        taille: payload.file.size,
        dateDepot: today,
        historiqueVersions: nextVersions,
      };
    } else {
      const docId = crypto.randomUUID();
      resultDoc = {
        id: docId,
        eleveId: eleve.id,
        ownerUid,
        ownerEmail,
        type: payload.type,
        statut: 'Déposé',
        version: 1,
        nomFichier: fileName,
        fileKey,
        mimeType,
        taille: payload.file.size,
        commentaire: '',
        dateDepot: today,
        historiqueVersions: [
          {
            version: 1,
            nomFichier: fileName,
            fileKey,
            mimeType,
            taille: payload.file.size,
            dateDepot: today,
            statut: 'Déposé',
          },
        ],
      };

      await fsSetDoc('documents', docId, {
        ...resultDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const user = this.lastState.utilisateurs.find((u) => u.id === eleve.utilisateurId);
    await this.upsertJournalEntry(
      actorUserId,
      'DEPOT_DOCUMENT',
      `Dépôt de ${payload.type} v${resultDoc.version} (${fileName}) pour ${user?.prenom ?? ''} ${user?.nom ?? eleve.id}.`
    );

    return resultDoc;
  }

  async downloadFichier(fileKey: string): Promise<FichierJoint | null> {
    const rec = await fsGetDoc<FichierJoint>('fichiers', fileKey);
    return rec ? (this.stripDocMeta(rec as unknown as Record<string, unknown>) as unknown as FichierJoint) : null;
  }

  async triggerDownloadFichier(fileKey?: string, fallbackName?: string): Promise<boolean> {
    if (!fileKey) return false;
    const rec = await this.downloadFichier(fileKey);
    if (!rec) return false;
    const blob = base64ToBlob(rec.base64, rec.mimeType);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = rec.fileName || fallbackName || 'document';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  }

  async reviewDocument(
    payload: {
      documentId: string;
      statut: Extract<StatutDocument, 'Validé' | 'À corriger'>;
      commentaire: string;
    },
    actorUserId: string
  ): Promise<void> {
    const docData = await fsGetDoc<DocumentRecherche>('documents', payload.documentId);
    if (!docData) throw new Error('Document introuvable.');

    const comment = clip(payload.commentaire, 1000);
    const versions = [...(docData.historiqueVersions ?? [])];
    if (versions.length > 0) {
      versions[versions.length - 1] = {
        ...versions[versions.length - 1],
        statut: payload.statut,
        commentaire: comment,
      };
    }

    await fsUpdateDoc('documents', payload.documentId, {
      statut: payload.statut,
      commentaire: comment,
      historiqueVersions: versions,
      updatedAt: serverTimestamp(),
    });

    const eleve = this.lastState.eleves.find((e) => e.id === docData.eleveId);
    const user = eleve ? this.lastState.utilisateurs.find((u) => u.id === eleve.utilisateurId) : undefined;

    await this.upsertJournalEntry(
      actorUserId,
      'VALIDATION_DOCUMENT',
      `${payload.statut === 'Validé' ? 'Validation' : 'Renvoi pour correction'} du document "${docData.type}" de ${user?.prenom ?? ''} ${user?.nom ?? ''}${comment ? ` : « ${comment} »` : '.'}`
    );
  }

  async createDemande(payload: Omit<DemandeStage, 'id'>, actorUserId: string): Promise<DemandeStage> {
    const eleve = await fsGetDoc<Eleve>('eleves', payload.eleveId);
    if (!eleve) {
      throw new Error('Relation invalide : l’élève spécifié n’existe pas.');
    }
    if (!payload.entrepriseNom.trim() || !payload.entrepriseCommune.trim()) {
      throw new Error('Le nom de l’entreprise et la commune sont obligatoires.');
    }

    const id = crypto.randomUUID();
    const created: DemandeStage = {
      id,
      eleveId: eleve.id,
      ownerUid: eleve.ownerUid || auth.currentUser?.uid || '',
      ownerEmail: eleve.ownerEmail || normalizeEmail(auth.currentUser?.email) || '',
      entrepriseNom: clip(payload.entrepriseNom, 160),
      entrepriseCommune: clip(payload.entrepriseCommune, 120),
      entrepriseContact: clip(payload.entrepriseContact, 160),
      statut: payload.statut,
      dateEnvoi: clip(payload.dateEnvoi, 20),
      dateRelance: clip(payload.dateRelance, 20),
      moyenUtilise: payload.moyenUtilise,
      dateEntretien: payload.dateEntretien ? clip(payload.dateEntretien, 20) : undefined,
      resultat: clip(payload.resultat, 1000),
      historiqueEchanges: payload.historiqueEchanges?.slice(0, 50),
    };

    await fsSetDoc('demandes', id, {
      ...created,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const u = this.lastState.utilisateurs.find((x) => x.id === eleve.utilisateurId);
    await this.upsertJournalEntry(
      actorUserId,
      'GESTION_DEMANDE',
      `Nouvelle demande (${created.statut}) pour ${u?.prenom ?? ''} ${u?.nom ?? ''} chez ${created.entrepriseNom} (${created.entrepriseCommune}).`
    );

    return created;
  }

  async updateDemande(demandeId: string, patch: Partial<DemandeStage>, actorUserId: string): Promise<void> {
    const dem = await fsGetDoc<DemandeStage>('demandes', demandeId);
    if (!dem) throw new Error('Demande introuvable.');

    const nextNom = patch.entrepriseNom !== undefined ? clip(patch.entrepriseNom, 160) : dem.entrepriseNom;
    if (!nextNom) throw new Error('Le nom de l’entreprise ne peut pas être vide.');
    const nextCommune =
      patch.entrepriseCommune !== undefined ? clip(patch.entrepriseCommune, 120) : dem.entrepriseCommune;
    if (!nextCommune) throw new Error('La commune de l’entreprise ne peut pas être vide.');

    const nextStatut = patch.statut ?? dem.statut;
    await fsUpdateDoc('demandes', demandeId, {
      entrepriseNom: nextNom,
      entrepriseCommune: nextCommune,
      entrepriseContact:
        patch.entrepriseContact !== undefined ? clip(patch.entrepriseContact, 160) : dem.entrepriseContact,
      statut: nextStatut,
      dateEnvoi: patch.dateEnvoi !== undefined ? clip(patch.dateEnvoi, 20) : dem.dateEnvoi,
      dateRelance: patch.dateRelance !== undefined ? clip(patch.dateRelance, 20) : dem.dateRelance,
      moyenUtilise: patch.moyenUtilise !== undefined ? patch.moyenUtilise : dem.moyenUtilise,
      dateEntretien: patch.dateEntretien !== undefined ? clip(patch.dateEntretien, 20) : dem.dateEntretien,
      resultat: patch.resultat !== undefined ? clip(patch.resultat, 1000) : dem.resultat,
      historiqueEchanges:
        patch.historiqueEchanges !== undefined ? patch.historiqueEchanges.slice(0, 50) : dem.historiqueEchanges,
      updatedAt: serverTimestamp(),
    });

    await this.upsertJournalEntry(
      actorUserId,
      'GESTION_DEMANDE',
      `Mise à jour demande chez ${nextNom} → ${nextStatut}.`
    );
  }

  async deleteDemande(demandeId: string, actorUserId: string): Promise<void> {
    const dem = await fsGetDoc<DemandeStage>('demandes', demandeId);
    await fsDeleteDoc('demandes', demandeId);
    await this.upsertJournalEntry(
      actorUserId,
      'SUPPRESSION_ARCHIVAGE',
      `Suppression de la demande chez ${dem?.entrepriseNom ?? demandeId}.`
    );
  }

  async savePronoteMapping(mapping: ImportMappingPronote): Promise<void> {
    const existing = await fsGetDoc<{ id: string; importSnapshots?: ImportBatchSnapshot[] }>('parametres', 'config');
    if (existing) {
      await fsUpdateDoc('parametres', 'config', {
        importMapping: mapping,
        updatedAt: serverTimestamp(),
      });
    } else {
      await fsSetDoc('parametres', 'config', {
        id: 'config',
        importMapping: mapping,
        importSnapshots: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  async importPronoteRows(rows: PronoteImportRowInput[], actorUserId: string): Promise<PronoteImportReport> {
    const batchId = crypto.randomUUID();
    const report: PronoteImportReport = {
      batchId,
      crees: 0,
      misAJour: 0,
      ignores: 0,
      doublonsDetectes: [],
      erreurs: [],
    };

    const snapshot: ImportBatchSnapshot = {
      id: batchId,
      date: new Date().toISOString(),
      createdEleveIds: [],
      createdUserIds: [],
      createdClasseIds: [],
      createdGroupeIds: [],
      updatedElevesBefore: [],
    };

    const currentClasses = [...this.lastState.classes];
    const currentGroupes = [...this.lastState.groupes];
    const currentEleves = [...this.lastState.eleves];
    const currentUsers = [...this.lastState.utilisateurs];

    const serverPreinscriptions = await fsGetDocs<Preinscription>(
      query(collection(db, 'preinscriptions'), limit(2000)),
      'preinscriptions'
    );
    const preMap = new Map(serverPreinscriptions.map((p) => [p.id, p]));
    const handledPreIds = new Set<string>();

    const seenInFile = new Set<string>();
    const defaultProf =
      currentUsers.find((u) => u.role === 'professeur' && u.statut === 'actif')?.id ?? actorUserId;

    type BatchOp = { type: 'set' | 'update'; col: string; id: string; data: Record<string, unknown> };
    const stage1ClassesOps: BatchOp[] = [];
    const stage2GroupesOps: BatchOp[] = [];
    const stage3EntitiesOps: BatchOp[] = [];
    const stage4ChildrenOps: BatchOp[] = [];

    rows.forEach((rawRow, idx) => {
      const ligne = idx + 2;
      const nom = clip(rawRow.nom, 100);
      const prenom = clip(rawRow.prenom, 100);
      const classeNom = clip(rawRow.classe, 80);
      const groupeNom = clip(rawRow.groupe, 80);
      const dateNaissance = clip(rawRow.dateNaissance, 20);
      const identifiantPronote = clip(rawRow.identifiantPronote, 60);
      const email = clip(normalizeEmail(rawRow.email), 200);

      if (!nom || !prenom || !classeNom) {
        report.erreurs.push({
          ligne,
          raison: 'Champ obligatoire manquant (nom, prénom ou classe).',
        });
        return;
      }

      const dedupKey = identifiantPronote
        ? `id:${normalizeText(identifiantPronote)}`
        : `npd:${normalizeText(nom)}|${normalizeText(prenom)}|${dateNaissance}`;

      if (seenInFile.has(dedupKey)) {
        report.ignores++;
        report.doublonsDetectes.push({
          ligne,
          identifiant: identifiantPronote || '—',
          nomComplet: `${prenom} ${nom}`,
          raison: 'Doublon détecté dans le même fichier CSV.',
        });
        return;
      }
      seenInFile.add(dedupKey);

      let classe = currentClasses.find((c) => normalizeText(c.nom) === normalizeText(classeNom));
      if (!classe) {
        const niveau: NiveauClasse = normalizeText(classeNom).includes('cap') ? 'CAP' : 'Bac Pro';
        const defaultStageDate = new Date();
        defaultStageDate.setDate(defaultStageDate.getDate() + 30);
        classe = {
          id: crypto.randomUUID(),
          nom: classeNom,
          niveau,
          anneeScolaire: '2026-2027',
          dateDebutStage: defaultStageDate.toISOString().slice(0, 10),
        };
        currentClasses.push(classe);
        snapshot.createdClasseIds.push(classe.id);
        stage1ClassesOps.push({
          type: 'set',
          col: 'classes',
          id: classe.id,
          data: { ...classe, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        });
      }

      const groupeIds: string[] = [];
      if (groupeNom) {
        let grp = currentGroupes.find(
          (g) => g.classeId === classe!.id && normalizeText(g.nom) === normalizeText(groupeNom)
        );
        if (!grp) {
          grp = {
            id: crypto.randomUUID(),
            nom: groupeNom,
            classeId: classe.id,
          };
          currentGroupes.push(grp);
          snapshot.createdGroupeIds.push(grp.id);
          stage2GroupesOps.push({
            type: 'set',
            col: 'groupes',
            id: grp.id,
            data: { ...grp, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
          });
        }
        groupeIds.push(grp.id);
      }

      let existingEleve = identifiantPronote
        ? currentEleves.find((e) => normalizeText(e.identifiantPronote) === normalizeText(identifiantPronote))
        : undefined;

      if (!existingEleve && dateNaissance) {
        existingEleve = currentEleves.find((e) => {
          const u = currentUsers.find((usr) => usr.id === e.utilisateurId);
          if (!u) return false;
          return (
            normalizeText(u.nom) === normalizeText(nom) &&
            normalizeText(u.prenom) === normalizeText(prenom) &&
            e.dateNaissance === dateNaissance
          );
        });
      }

      if (existingEleve) {
        snapshot.updatedElevesBefore.push(structuredClone(existingEleve));
        const oldClasseId = existingEleve.classeId;
        const changedClass = oldClasseId !== classe.id;

        if (changedClass) {
          const histId = crypto.randomUUID();
          stage4ChildrenOps.push({
            type: 'set',
            col: 'historiqueClasses',
            id: histId,
            data: {
              id: histId,
              eleveId: existingEleve.id,
              ownerUid: existingEleve.ownerUid ?? '',
              ownerEmail: email || existingEleve.ownerEmail || '',
              ancienneClasseId: oldClasseId,
              nouvelleClasseId: classe.id,
              dateEffet: new Date().toISOString().slice(0, 10),
              auteur: 'Import Pronote',
              commentaire: 'Mise à jour automatique lors de l’import CSV Pronote (documents conservés).',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });
        }

        const nextGroupes = (groupeIds.length > 0 ? groupeIds : existingEleve.groupeIds).slice(0, 20);
        const nextDob = dateNaissance || existingEleve.dateNaissance;
        const nextEmail = email || existingEleve.ownerEmail || '';

        stage3EntitiesOps.push({
          type: 'update',
          col: 'eleves',
          id: existingEleve.id,
          data: {
            classeId: classe.id,
            groupeIds: nextGroupes,
            dateNaissance: nextDob,
            ownerEmail: nextEmail,
            updatedAt: serverTimestamp(),
          },
        });

        existingEleve.classeId = classe.id;
        existingEleve.groupeIds = nextGroupes;
        existingEleve.dateNaissance = nextDob;

        report.misAJour++;
        report.doublonsDetectes.push({
          ligne,
          identifiant: existingEleve.identifiantPronote,
          nomComplet: `${prenom} ${nom}`,
          raison: changedClass
            ? 'Élève existant rapproché : classe et groupe mis à jour sans écraser les documents.'
            : 'Élève existant rapproché : affectation confirmée sans écraser les documents.',
        });
      } else {
        const eleveId = crypto.randomUUID();
        const identifiant = buildIdentifiant(prenom, nom, currentUsers);
        const userId = crypto.randomUUID();

        const newUser: Utilisateur = {
          id: userId,
          identifiant,
          role: 'eleve',
          nom,
          prenom,
          email,
          statut: 'actif',
          modeAuthentification: 'local',
          eleveId,
        };
        currentUsers.push(newUser);
        snapshot.createdUserIds.push(userId);
        stage3EntitiesOps.push({
          type: 'set',
          col: 'utilisateurs',
          id: userId,
          data: { ...newUser, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        });

        if (email) {
          const preId = emailToPreinscriptionId(email);
          if (!handledPreIds.has(preId)) {
            handledPreIds.add(preId);
            const existingPre = preMap.get(preId);
            if (!existingPre) {
              stage3EntitiesOps.push({
                type: 'set',
                col: 'preinscriptions',
                id: preId,
                data: {
                  id: preId,
                  email,
                  role: 'eleve',
                  nom,
                  prenom,
                  eleveId,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
              });
            } else if (existingPre.role === 'eleve') {
              stage3EntitiesOps.push({
                type: 'update',
                col: 'preinscriptions',
                id: preId,
                data: {
                  email,
                  role: 'eleve',
                  nom,
                  prenom,
                  eleveId,
                  updatedAt: serverTimestamp(),
                },
              });
            }
          }
        }

        const grpRefId = groupeIds
          .map((gid) => currentGroupes.find((g) => g.id === gid)?.professeurReferentId?.trim())
          .find(Boolean);
        const hasInheritedRef = Boolean(grpRefId || classe.professeurReferentId?.trim());

        const newEleve: Eleve = {
          id: eleveId,
          utilisateurId: userId,
          ownerUid: '',
          ownerEmail: email,
          classeId: classe.id,
          groupeIds,
          identifiantPronote: identifiantPronote || `PRN-${Math.floor(2100 + Math.random() * 7800)}`,
          dateNaissance: dateNaissance || '2009-01-01',
          projetProfessionnel: 'À définir avec le professeur référent',
          professeurReferentId: hasInheritedRef ? '' : defaultProf,
          statut: 'actif',
        };
        currentEleves.push(newEleve);
        snapshot.createdEleveIds.push(eleveId);
        stage3EntitiesOps.push({
          type: 'set',
          col: 'eleves',
          id: eleveId,
          data: { ...newEleve, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        });

        const docTypes: TypeDocument[] = ['CV', 'Lettre de motivation', 'Document réponse'];
        for (const type of docTypes) {
          const docId = crypto.randomUUID();
          stage4ChildrenOps.push({
            type: 'set',
            col: 'documents',
            id: docId,
            data: {
              id: docId,
              eleveId,
              ownerUid: '',
              ownerEmail: email,
              type,
              statut: 'À produire',
              version: 0,
              nomFichier: '',
              commentaire: '',
              dateDepot: '',
              historiqueVersions: [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });
        }

        report.crees++;
      }
    });

    // Exécuter les écritures par phases ordonnées selon les dépendances des règles Firestore (<= 400 ops / batch)
    const commitStage = async (stageOps: BatchOp[], stageLabel: string) => {
      const CHUNK = 400;
      for (let i = 0; i < stageOps.length; i += CHUNK) {
        const slice = stageOps.slice(i, i + CHUNK);
        const batch = writeBatch(db);
        for (const op of slice) {
          const ref = doc(db, op.col, op.id);
          if (op.type === 'set') {
            batch.set(ref, stripUndefined(op.data));
          } else {
            batch.update(ref, stripUndefined(op.data));
          }
        }
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `importPronoteRows/${stageLabel}`);
        }
      }
    };

    await commitStage(stage1ClassesOps, 'classes');
    await commitStage(stage2GroupesOps, 'groupes');
    await commitStage(stage3EntitiesOps, 'eleves');
    await commitStage(stage4ChildrenOps, 'documents');

    // Sauvegarder le snapshot pour annulation éventuelle
    const existingParam = await fsGetDoc<{ id: string; importSnapshots?: ImportBatchSnapshot[] }>(
      'parametres',
      'config'
    );
    const nextSnaps = [snapshot, ...(existingParam?.importSnapshots ?? [])].slice(0, 20);
    if (existingParam) {
      await fsUpdateDoc('parametres', 'config', {
        importSnapshots: nextSnaps,
        updatedAt: serverTimestamp(),
      });
    } else {
      await fsSetDoc('parametres', 'config', {
        id: 'config',
        importSnapshots: nextSnaps,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await this.upsertJournalEntry(
      actorUserId,
      'IMPORT_PRONOTE',
      `Import CSV Pronote : ${report.crees} créé(s), ${report.misAJour} mis à jour, ${report.ignores} ignoré(s), ${report.erreurs.length} erreur(s).`,
      { importBatchId: batchId }
    );

    return report;
  }

  async undoPronoteImport(batchId: string, actorUserId: string): Promise<void> {
    const paramDoc = await fsGetDoc<{ id: string; importSnapshots?: ImportBatchSnapshot[] }>('parametres', 'config');
    const snaps = paramDoc?.importSnapshots ?? [];
    const snap = snaps.find((s) => s.id === batchId);
    if (!snap) throw new Error('Instantané d’import introuvable ou déjà annulé.');

    for (const prev of snap.updatedElevesBefore) {
      await fsUpdateDoc('eleves', prev.id, {
        classeId: prev.classeId,
        groupeIds: prev.groupeIds,
        dateNaissance: prev.dateNaissance,
        updatedAt: serverTimestamp(),
      });
    }

    for (const eleveId of snap.createdEleveIds) {
      const [docs, dems] = await Promise.all([
        fsGetDocs<DocumentRecherche>(
          query(collection(db, 'documents'), where('eleveId', '==', eleveId), limit(50)),
          'documents'
        ),
        fsGetDocs<DemandeStage>(
          query(collection(db, 'demandes'), where('eleveId', '==', eleveId), limit(100)),
          'demandes'
        ),
      ]);
      for (const d of docs) await fsDeleteDoc('documents', d.id);
      for (const dem of dems) await fsDeleteDoc('demandes', dem.id);
      await fsDeleteDoc('eleves', eleveId);
    }

    for (const uid of snap.createdUserIds) {
      if (uid !== actorUserId) {
        await fsDeleteDoc('utilisateurs', uid).catch(() => {});
      }
    }
    for (const gid of snap.createdGroupeIds) {
      await fsDeleteDoc('groupes', gid).catch(() => {});
    }
    for (const cid of snap.createdClasseIds) {
      await fsDeleteDoc('classes', cid).catch(() => {});
    }

    await fsUpdateDoc('parametres', 'config', {
      importSnapshots: snaps.filter((s) => s.id !== batchId),
      updatedAt: serverTimestamp(),
    });

    const originalLog = this.lastState.journal.find((j) => j.importBatchId === batchId);
    if (originalLog) {
      await fsUpdateDoc('journal', originalLog.id, {
        annule: true,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }

    await this.upsertJournalEntry(
      actorUserId,
      'ANNULATION_IMPORT',
      `Annulation de l’import Pronote (${snap.createdEleveIds.length} création(s) retirée(s), ${snap.updatedElevesBefore.length} élève(s) restauré(s)).`
    );
  }

  async exportBackupJSON(actorUserId: string): Promise<ExportBackupPayload> {
    const currentUser = this.lastState.utilisateurs.find((u) => u.id === actorUserId);
    const state = currentUser ? await this.loadForUser(currentUser) : this.lastState;

    const fichiersPayload: Array<{
      fileKey: string;
      fileName: string;
      mimeType: string;
      size: number;
      base64: string;
    }> = [];

    const docFileKeys = new Set<string>();
    for (const d of state.documents) {
      if (d.fileKey) docFileKeys.add(d.fileKey);
      for (const v of d.historiqueVersions ?? []) {
        if (v.fileKey) docFileKeys.add(v.fileKey);
      }
    }

    for (const key of docFileKeys) {
      try {
        const f = await this.downloadFichier(key);
        if (f) {
          fichiersPayload.push({
            fileKey: f.id,
            fileName: f.fileName,
            mimeType: f.mimeType,
            size: f.size,
            base64: f.base64,
          });
        }
      } catch {
        // Ignorer un fichier manquant
      }
    }

    await this.upsertJournalEntry(actorUserId, 'EXPORT_DONNEES', 'Export complet des données au format JSON.');

    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      appKey: APP_BACKUP_KEY,
      data: state,
      fichiers: fichiersPayload,
    };
  }

  async importBackupJSON(rawText: string, actorUserId: string): Promise<void> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error('Le fichier sélectionné n’est pas un JSON valide.');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Structure de sauvegarde invalide.');
    }

    const candidate = parsed as Partial<ExportBackupPayload> & Record<string, unknown>;
    const rawToLoad = (
      candidate.data && typeof candidate.data === 'object' ? candidate.data : candidate
    ) as Record<string, unknown>;

    const requiredArrays: Array<keyof AppDatabaseState> = [
      'utilisateurs',
      'eleves',
      'classes',
      'groupes',
      'documents',
      'demandes',
      'historiqueClasses',
    ];

    for (const key of requiredArrays) {
      if (!Array.isArray(rawToLoad[key])) {
        throw new Error(`Structure de sauvegarde invalide : le champ "${key}" est absent ou incorrect.`);
      }
    }

    const data = rawToLoad as unknown as AppDatabaseState;
    const eleveIds = new Set(data.eleves.map((e) => e.id));
    for (const d of data.documents) {
      if (!eleveIds.has(d.eleveId)) {
        throw new Error(`Intégrité invalide : le document "${d.id}" référence un élève inexistant.`);
      }
    }
    for (const dem of data.demandes) {
      if (!eleveIds.has(dem.eleveId) || !dem.entrepriseNom?.trim()) {
        throw new Error(`Intégrité invalide : la demande "${dem.id}" est incomplète ou invalide.`);
      }
    }

    for (const cls of data.classes) {
      await fsUpsertDoc('classes', cls.id, {
        id: cls.id,
        nom: clip(cls.nom, 80),
        niveau: cls.niveau,
        anneeScolaire: clip(cls.anneeScolaire, 20),
        dateDebutStage: clip(cls.dateDebutStage, 20),
        professeurReferentId:
          cls.professeurReferentId !== undefined ? clip(cls.professeurReferentId, 128) : undefined,
      });
    }

    for (const grp of data.groupes) {
      await fsUpsertDoc('groupes', grp.id, {
        id: grp.id,
        nom: clip(grp.nom, 80),
        classeId: grp.classeId,
        dateDebutStage: grp.dateDebutStage !== undefined ? clip(grp.dateDebutStage, 20) : undefined,
        professeurReferentId:
          grp.professeurReferentId !== undefined ? clip(grp.professeurReferentId, 128) : undefined,
      });
    }

    for (const el of data.eleves) {
      await fsUpsertDoc('eleves', el.id, {
        id: el.id,
        utilisateurId: el.utilisateurId,
        ownerUid: el.ownerUid ?? '',
        ownerEmail: clip(normalizeEmail(el.ownerEmail), 200),
        classeId: el.classeId,
        groupeIds: (el.groupeIds ?? []).slice(0, 20),
        identifiantPronote: clip(el.identifiantPronote, 60),
        dateNaissance: clip(el.dateNaissance, 20),
        dateDebutStage: el.dateDebutStage !== undefined ? clip(el.dateDebutStage, 20) : undefined,
        projetProfessionnel: clip(el.projetProfessionnel, 300),
        professeurReferentId: clip(el.professeurReferentId, 128),
        statut: el.statut,
        dateArchivage: el.dateArchivage ? clip(el.dateArchivage, 30) : undefined,
      });
    }

    for (const docItem of data.documents) {
      await fsUpsertDoc('documents', docItem.id, {
        id: docItem.id,
        eleveId: docItem.eleveId,
        ownerUid: docItem.ownerUid ?? '',
        ownerEmail: clip(normalizeEmail(docItem.ownerEmail), 200),
        type: docItem.type,
        statut: docItem.statut,
        version: docItem.version ?? 0,
        nomFichier: clip(docItem.nomFichier, 255),
        fileKey: docItem.fileKey ? clip(docItem.fileKey, 128) : undefined,
        mimeType: docItem.mimeType ? clip(docItem.mimeType, 120) : undefined,
        taille: docItem.taille,
        commentaire: clip(docItem.commentaire, 1000),
        dateDepot: clip(docItem.dateDepot, 30),
        historiqueVersions: (docItem.historiqueVersions ?? []).slice(0, 50),
      });
    }

    if (Array.isArray(candidate.fichiers)) {
      const eleveMap = new Map(data.eleves.map((e) => [e.id, e]));
      for (const f of candidate.fichiers) {
        const linkedDoc = data.documents.find(
          (d) => d.fileKey === f.fileKey || d.historiqueVersions?.some((v) => v.fileKey === f.fileKey)
        );
        if (linkedDoc && f.base64 && f.base64.length <= 980000) {
          const el = eleveMap.get(linkedDoc.eleveId);
          await fsUpsertDoc('fichiers', f.fileKey, {
            id: f.fileKey,
            eleveId: linkedDoc.eleveId,
            ownerUid: el?.ownerUid ?? '',
            ownerEmail: el?.ownerEmail ?? '',
            fileName: clip(f.fileName, 255) || 'document',
            mimeType: clip(f.mimeType, 120),
            size: Math.min(f.size ?? 0, 750000),
            base64: f.base64,
          });
        }
      }
    }

    for (const dem of data.demandes) {
      await fsUpsertDoc('demandes', dem.id, {
        id: dem.id,
        eleveId: dem.eleveId,
        ownerUid: dem.ownerUid ?? '',
        ownerEmail: clip(normalizeEmail(dem.ownerEmail), 200),
        entrepriseNom: clip(dem.entrepriseNom, 160),
        entrepriseCommune: clip(dem.entrepriseCommune || 'Non précisée', 120),
        entrepriseContact: clip(dem.entrepriseContact, 160),
        statut: dem.statut,
        dateEnvoi: clip(dem.dateEnvoi, 20),
        dateRelance: clip(dem.dateRelance, 20),
        moyenUtilise: dem.moyenUtilise,
        dateEntretien: dem.dateEntretien ? clip(dem.dateEntretien, 20) : undefined,
        resultat: clip(dem.resultat, 1000),
        historiqueEchanges: dem.historiqueEchanges?.slice(0, 50),
      });
    }

    await this.upsertJournalEntry(
      actorUserId,
      'IMPORT_SAUVEGARDE',
      `Restauration d’une sauvegarde JSON dans Firestore (${data.eleves.length} élève(s), ${data.demandes.length} demande(s)).`
    );
  }
}

export const dataService = new FirestoreDataService();
