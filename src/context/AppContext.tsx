import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut as fbSignOut,
  updatePassword,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { dataService, emptyAppState } from '../services/dataService';
import { auth, EMAIL_FOR_SIGNIN_STORAGE_KEY, googleProvider } from '../services/firebase';
import {
  AppDatabaseState,
  Classe,
  DemandeStage,
  DocumentRecherche,
  Eleve,
  RoleUtilisateur,
  ScreenId,
  Utilisateur,
} from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface PendingInviteInfo {
  token: string;
  email: string;
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  loadingData: boolean;
  needsEmailVerification: boolean;
  pendingInvite: PendingInviteInfo | null;
  pendingEmailLinkHref: string | null;
  needsPasswordSetup: boolean;
  dismissPasswordSetup: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmailPassword: (email: string, password: string) => Promise<void>;
  registerWithEmailPassword: (params: {
    email: string;
    password: string;
    nom: string;
    prenom: string;
    inviteToken?: string;
  }) => Promise<{ needsVerification: boolean }>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<void>;
  completeEmailLinkSignIn: (email: string, href?: string) => Promise<void>;
  updateMyPassword: (newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
  state: AppDatabaseState;
  refreshState: () => Promise<void>;
  currentUser: Utilisateur | null;
  activeScreen: ScreenId;
  navigate: (screen: ScreenId, eleveId?: string) => void;
  selectedEleveId: string | null;
  setSelectedEleveId: (id: string | null) => void;
  accessibleClasses: Classe[];
  accessibleEleves: Eleve[];
  accessibleDocuments: DocumentRecherche[];
  accessibleDemandes: DemandeStage[];
  currentEleve: Eleve | null;
  toasts: ToastMessage[];
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Identifiant ou mot de passe incorrect.';
    case 'auth/invalid-email':
      return 'L’adresse email saisie n’est pas valide.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse email. Essayez de vous connecter ou réinitialisez votre mot de passe.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives effectuées. Veuillez patienter quelques instants avant de réessayer.';
    case 'auth/operation-not-allowed':
      return 'La connexion par email/mot de passe doit être activée dans la console Firebase (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain':
      return `Domaine non autorisé (${window.location.hostname}). Ajoutez ce domaine dans la console Firebase : Authentication → Paramètres → Domaines autorisés.`;
    case 'auth/requires-recent-login':
      return 'Par sécurité, veuillez vous déconnecter puis vous reconnecter avant de modifier votre mot de passe.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'Ce lien de connexion est expiré ou a déjà été utilisé. Demandez un nouveau lien à votre administrateur.';
    default:
      return err instanceof Error ? err.message : 'Erreur d’authentification.';
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<Utilisateur | null>(null);
  const [state, setState] = useState<AppDatabaseState>(() => emptyAppState());
  const [loadingData, setLoadingData] = useState(true);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [pendingInvite, setPendingInvite] = useState<PendingInviteInfo | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('invite')?.trim();
    const email = params.get('email')?.trim().toLowerCase();
    if (token && email) return { token, email };
    return null;
  });

  const [pendingEmailLinkHref, setPendingEmailLinkHref] = useState<string | null>(null);
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);

  const pendingRegistrationMetaRef = useRef<{
    inviteToken?: string;
    nom?: string;
    prenom?: string;
  } | null>(null);

  const [activeScreen, setActiveScreen] = useState<ScreenId>('tableau_de_bord');
  const [selectedEleveId, setSelectedEleveId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissPasswordSetup = useCallback(() => {
    setNeedsPasswordSetup(false);
  }, []);

  const clearUrlAuthParams = useCallback(() => {
    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const bootstrapAndLoad = useCallback(
    async (fbUser: FirebaseUser) => {
      setLoadingData(true);
      setNeedsEmailVerification(false);
      try {
        if (!fbUser.emailVerified) {
          await fbUser.reload().catch(() => {});
        }
        const activeFbUser = auth.currentUser ?? fbUser;
        if (activeFbUser.emailVerified) {
          const tokenResult = await activeFbUser.getIdTokenResult().catch(() => null);
          if (tokenResult?.claims?.email_verified !== true) {
            await activeFbUser.getIdToken(true);
          }
        }

        const regMeta = pendingRegistrationMetaRef.current;
        const inviteToken = regMeta?.inviteToken || pendingInvite?.token;
        const profile = await dataService.ensureUserProfile(activeFbUser, {
          inviteToken,
          nom: regMeta?.nom,
          prenom: regMeta?.prenom,
        });

        if (!profile) {
          setCurrentUser(null);
          setState(emptyAppState());
          setNeedsEmailVerification(true);
          return;
        }

        pendingRegistrationMetaRef.current = null;
        if (pendingInvite) {
          setPendingInvite(null);
          clearUrlAuthParams();
        }

        setCurrentUser(profile);
        const loaded = await dataService.loadForUser(profile);
        setState(loaded);

        if (profile.role === 'eleve') {
          const myEleve =
            loaded.eleves.find((e) => e.id === profile.eleveId || e.utilisateurId === profile.id) ??
            loaded.eleves[0] ??
            null;
          setSelectedEleveId(myEleve?.id ?? null);
          setActiveScreen('fiche_eleve');
        } else {
          setSelectedEleveId(null);
          setActiveScreen('tableau_de_bord');
        }
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setLoadingData(false);
      }
    },
    [pendingInvite, clearUrlAuthParams]
  );

  // Gérer automatiquement la finalisation d'un lien de connexion Firebase (?mode=signIn...)
  useEffect(() => {
    const href = window.location.href;
    if (!isSignInWithEmailLink(auth, href)) return;

    const params = new URLSearchParams(window.location.search);
    const emailFromUrl = params.get('email')?.trim().toLowerCase() ?? '';
    const emailFromStorage = window.localStorage.getItem(EMAIL_FOR_SIGNIN_STORAGE_KEY) ?? '';
    const email = emailFromUrl || emailFromStorage;

    if (!email) {
      setPendingEmailLinkHref(href);
      return;
    }

    (async () => {
      try {
        await signInWithEmailLink(auth, email, href);
        window.localStorage.removeItem(EMAIL_FOR_SIGNIN_STORAGE_KEY);
        if (params.get('setupPassword') === '1') {
          setNeedsPasswordSetup(true);
        }
        clearUrlAuthParams();
        notify('Connexion par lien email réussie.', 'success');
      } catch (err) {
        notify(mapFirebaseAuthError(err), 'error');
      }
    })();
  }, [clearUrlAuthParams, notify]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setCurrentUser(null);
        setState(emptyAppState());
        setSelectedEleveId(null);
        setActiveScreen('tableau_de_bord');
        setNeedsEmailVerification(false);
        setLoadingData(false);
        return;
      }
      await bootstrapAndLoad(fbUser);
    });
    return () => unsub();
  }, [bootstrapAndLoad]);

  const refreshState = useCallback(async () => {
    const fbUser = auth.currentUser ?? firebaseUser;
    if (!fbUser) return;
    try {
      const profile = await dataService.ensureUserProfile(fbUser);
      if (!profile) {
        setNeedsEmailVerification(true);
        return;
      }
      setCurrentUser(profile);
      const loaded = await dataService.loadForUser(profile);
      setState(loaded);
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    }
  }, [firebaseUser]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        notify('Connexion Google annulée.', 'info');
        return;
      }
      if (code === 'auth/popup-blocked') {
        notify('La fenêtre de connexion Google a été bloquée par votre navigateur. Veuillez autoriser les pop-ups.', 'error');
        return;
      }
      notify(mapFirebaseAuthError(err), 'error');
    }
  }, [notify]);

  const signInWithEmailPassword = useCallback(
    async (email: string, password: string) => {
      try {
        await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        notify(msg, 'error');
        throw new Error(msg);
      }
    },
    [notify]
  );

  const registerWithEmailPassword = useCallback(
    async (params: {
      email: string;
      password: string;
      nom: string;
      prenom: string;
      inviteToken?: string;
    }): Promise<{ needsVerification: boolean }> => {
      const normalizedEmail = params.email.trim().toLowerCase();
      const trimmedNom = params.nom.trim();
      const trimmedPrenom = params.prenom.trim();

      pendingRegistrationMetaRef.current = {
        inviteToken: params.inviteToken,
        nom: trimmedNom,
        prenom: trimmedPrenom,
      };

      try {
        const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, params.password);
        const displayName = `${trimmedPrenom} ${trimmedNom}`.trim();
        if (displayName) {
          await updateProfile(cred.user, { displayName }).catch(() => {});
        }
        if (!params.inviteToken) {
          await sendEmailVerification(cred.user).catch(() => {});
          notify(
            `Compte créé ! Un email de vérification a été envoyé à ${normalizedEmail}.`,
            'info'
          );
          return { needsVerification: true };
        }
        notify('Compte créé et activé avec succès !', 'success');
        return { needsVerification: false };
      } catch (err) {
        pendingRegistrationMetaRef.current = null;
        const msg = mapFirebaseAuthError(err);
        notify(msg, 'error');
        throw new Error(msg);
      }
    },
    [notify]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      const normalized = email.trim().toLowerCase();
      try {
        await sendPasswordResetEmail(auth, normalized);
        notify(`Email de réinitialisation du mot de passe envoyé à ${normalized}.`, 'success');
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        notify(msg, 'error');
        throw new Error(msg);
      }
    },
    [notify]
  );

  const resendVerificationEmail = useCallback(async () => {
    const fbUser = auth.currentUser ?? firebaseUser;
    if (!fbUser) return;
    try {
      await sendEmailVerification(fbUser);
      notify(`Email de vérification renvoyé à ${fbUser.email}.`, 'success');
    } catch (err) {
      notify(mapFirebaseAuthError(err), 'error');
    }
  }, [firebaseUser, notify]);

  const refreshEmailVerification = useCallback(async () => {
    const fbUser = auth.currentUser ?? firebaseUser;
    if (!fbUser) return;
    try {
      await fbUser.reload();
      const updated = auth.currentUser ?? fbUser;
      setFirebaseUser(updated);
      if (!updated.emailVerified) {
        notify('Votre adresse email n’est pas encore marquée comme vérifiée. Cliquez sur le lien reçu dans votre messagerie.', 'info');
        return;
      }
      await updated.getIdToken(true);
      await bootstrapAndLoad(updated);
      notify('Adresse email vérifiée avec succès.', 'success');
    } catch (err) {
      notify(mapFirebaseAuthError(err), 'error');
    }
  }, [firebaseUser, bootstrapAndLoad, notify]);

  const completeEmailLinkSignIn = useCallback(
    async (email: string, href?: string) => {
      const targetHref = href || pendingEmailLinkHref || window.location.href;
      try {
        await signInWithEmailLink(auth, email.trim().toLowerCase(), targetHref);
        window.localStorage.removeItem(EMAIL_FOR_SIGNIN_STORAGE_KEY);
        setPendingEmailLinkHref(null);
        setNeedsPasswordSetup(true);
        clearUrlAuthParams();
        notify('Connexion par lien email réussie.', 'success');
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        notify(msg, 'error');
        throw new Error(msg);
      }
    },
    [pendingEmailLinkHref, clearUrlAuthParams, notify]
  );

  const updateMyPassword = useCallback(
    async (newPassword: string) => {
      const fbUser = auth.currentUser ?? firebaseUser;
      if (!fbUser) throw new Error('Session expirée.');
      try {
        await updatePassword(fbUser, newPassword);
        setNeedsPasswordSetup(false);
        notify('Mot de passe enregistré. Vous pouvez désormais vous connecter avec votre email et ce mot de passe.', 'success');
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        notify(msg, 'error');
        throw new Error(msg);
      }
    },
    [firebaseUser, notify]
  );

  const signOut = useCallback(async () => {
    await fbSignOut(auth);
    setCurrentUser(null);
    setState(emptyAppState());
    setSelectedEleveId(null);
    setActiveScreen('tableau_de_bord');
    setNeedsEmailVerification(false);
    setNeedsPasswordSetup(false);
    notify('Vous avez été déconnecté(e).', 'info');
  }, [notify]);

  const currentEleve = useMemo<Eleve | null>(() => {
    if (!currentUser || currentUser.role !== 'eleve') return null;
    return (
      state.eleves.find((e) => e.id === currentUser.eleveId || e.utilisateurId === currentUser.id) ??
      state.eleves[0] ??
      null
    );
  }, [currentUser, state.eleves]);

  const accessibleClasses = useMemo<Classe[]>(() => {
    if (!currentUser || currentUser.statut !== 'actif') return [];
    if (currentUser.role === 'admin' || currentUser.role === 'coordinateur') {
      return state.classes;
    }
    if (currentUser.role === 'professeur') {
      const managed = currentUser.classeIdsGerees;
      if (managed && managed.length > 0) {
        return state.classes.filter((c) => managed.includes(c.id));
      }
      const refClasseIds = new Set<string>([
        ...state.classes.filter((c) => c.professeurReferentId === currentUser.id).map((c) => c.id),
        ...state.groupes.filter((g) => g.professeurReferentId === currentUser.id).map((g) => g.classeId),
        ...state.eleves.filter((e) => e.professeurReferentId === currentUser.id).map((e) => e.classeId),
      ]);
      return refClasseIds.size > 0 ? state.classes.filter((c) => refClasseIds.has(c.id)) : state.classes;
    }
    return currentEleve ? state.classes.filter((c) => c.id === currentEleve.classeId) : [];
  }, [currentUser, currentEleve, state.classes, state.groupes, state.eleves]);

  const accessibleEleves = useMemo<Eleve[]>(() => {
    if (!currentUser || currentUser.statut !== 'actif') return [];
    if (currentUser.role === 'admin' || currentUser.role === 'coordinateur') {
      return state.eleves;
    }
    if (currentUser.role === 'professeur') {
      const classIds = new Set(accessibleClasses.map((c) => c.id));
      const refGroupIds = new Set(
        state.groupes.filter((g) => g.professeurReferentId === currentUser.id).map((g) => g.id)
      );
      return state.eleves.filter(
        (e) =>
          classIds.has(e.classeId) ||
          e.professeurReferentId === currentUser.id ||
          e.groupeIds.some((gid) => refGroupIds.has(gid))
      );
    }
    return currentEleve ? [currentEleve] : [];
  }, [currentUser, currentEleve, accessibleClasses, state.groupes, state.eleves]);

  const accessibleDocuments = useMemo<DocumentRecherche[]>(() => {
    const allowedIds = new Set(accessibleEleves.map((e) => e.id));
    return state.documents.filter((d) => allowedIds.has(d.eleveId));
  }, [accessibleEleves, state.documents]);

  const accessibleDemandes = useMemo<DemandeStage[]>(() => {
    const allowedIds = new Set(accessibleEleves.map((e) => e.id));
    return state.demandes.filter((d) => allowedIds.has(d.eleveId));
  }, [accessibleEleves, state.demandes]);

  const navigate = useCallback(
    (screen: ScreenId, eleveId?: string) => {
      if (eleveId) {
        setSelectedEleveId(eleveId);
      } else if (screen === 'fiche_eleve' && currentUser?.role === 'eleve' && currentEleve) {
        setSelectedEleveId(currentEleve.id);
      }
      setActiveScreen(screen);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentUser?.role, currentEleve]
  );

  if (asyncError) {
    throw asyncError;
  }

  return (
    <AppContext.Provider
      value={{
        authReady,
        firebaseUser,
        loadingData,
        needsEmailVerification,
        pendingInvite,
        pendingEmailLinkHref,
        needsPasswordSetup,
        dismissPasswordSetup,
        signInWithGoogle,
        signInWithEmailPassword,
        registerWithEmailPassword,
        sendPasswordReset,
        resendVerificationEmail,
        refreshEmailVerification,
        completeEmailLinkSignIn,
        updateMyPassword,
        signOut,
        state,
        refreshState,
        currentUser,
        activeScreen,
        navigate,
        selectedEleveId,
        setSelectedEleveId,
        accessibleClasses,
        accessibleEleves,
        accessibleDocuments,
        accessibleDemandes,
        currentEleve,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-md ${
              t.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : t.type === 'info'
                ? 'border-sky-200 bg-sky-50 text-sky-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-xs font-semibold opacity-70 hover:opacity-100"
              aria-label="Fermer la notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans AppProvider.');
  return ctx;
}

export function roleLabel(role: RoleUtilisateur): string {
  switch (role) {
    case 'eleve':
      return 'Élève';
    case 'professeur':
      return 'Professeur référent';
    case 'coordinateur':
      return 'Coordinateur';
    case 'admin':
      return 'Administrateur';
  }
}
