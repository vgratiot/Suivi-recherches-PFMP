import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

type AuthTab = 'login' | 'register' | 'reset';

export const ConnexionScreen: React.FC = () => {
  const {
    signInWithGoogle,
    signInWithEmailPassword,
    registerWithEmailPassword,
    sendPasswordReset,
    pendingInvite,
    pendingEmailLinkHref,
    completeEmailLinkSignIn,
    notify,
  } = useApp();

  const [tab, setTab] = useState<AuthTab>(pendingInvite ? 'register' : 'login');
  const [email, setEmail] = useState(pendingInvite?.email ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emailLinkConfirmInput, setEmailLinkConfirmInput] = useState('');

  useEffect(() => {
    if (pendingInvite) {
      setTab('register');
      setEmail(pendingInvite.email);
    }
  }, [pendingInvite]);

  const handleGoogleLogin = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      notify('Veuillez saisir votre adresse e-mail complète.', 'error');
      return;
    }
    if (!password) {
      notify('Veuillez saisir votre mot de passe.', 'error');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmailPassword(cleanEmail, password);
    } catch {
      // Notification déjà affichée par AppContext
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = (pendingInvite ? pendingInvite.email : email).trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      notify('Veuillez saisir une adresse email valide.', 'error');
      return;
    }
    if (!prenom.trim() || !nom.trim()) {
      notify('Veuillez renseigner votre prénom et votre nom.', 'error');
      return;
    }
    if (password.length < 6) {
      notify('Le mot de passe doit contenir au moins 6 caractères.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      notify('Les deux mots de passe ne correspondent pas.', 'error');
      return;
    }

    setBusy(true);
    try {
      await registerWithEmailPassword({
        email: cleanEmail,
        password,
        nom: nom.trim(),
        prenom: prenom.trim(),
        inviteToken: pendingInvite?.token,
      });
    } catch {
      // Notification déjà affichée par AppContext
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      notify('Veuillez saisir votre adresse email.', 'error');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordReset(cleanEmail);
      setTab('login');
    } catch {
      // Notification déjà affichée par AppContext
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteEmailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailLinkConfirmInput.trim().includes('@')) {
      notify('Veuillez saisir l’adresse email qui a reçu le lien de connexion.', 'error');
      return;
    }
    setBusy(true);
    try {
      await completeEmailLinkSignIn(emailLinkConfirmInput);
    } catch {
      // Notification déjà affichée
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          {/* En-tête LPO Jules Verne */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 px-6 py-5 sm:px-8 sm:py-6 bg-[#192F59] text-white border-b-2 border-[#3DB166]">
            <img
              src="/assets/aistudio/images_9499f161.jpeg"
              alt="Logo LPO Jules Verne"
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl object-contain bg-white p-1.5 shrink-0"
            />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#50BD77]">
                Lycée Polyvalent Jules Verne · CAP &amp; Bac Pro
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white text-balance">
                Suivi des recherches de stage
              </h1>
              <p className="mt-1.5 text-sm text-[#D4E1FA]">
                Plateforme centralisée de dépôt de documents et de suivi des candidatures en entreprise.
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
          {/* Cas spécial : finalisation d'un lien email Firebase ouvert sur un autre navigateur */}
          {pendingEmailLinkHref && (
            <form
              onSubmit={handleCompleteEmailLink}
              className="rounded-xl border border-[#192F59]/20 bg-[#EEF3FA] p-4 space-y-3"
            >
              <p className="text-sm font-semibold text-[#192F59]">
                Finaliser votre connexion par lien email
              </p>
              <p className="text-xs text-slate-700">
                Par sécurité, confirmez l’adresse email sur laquelle vous avez reçu ce lien de connexion :
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={emailLinkConfirmInput}
                  onChange={(e) => setEmailLinkConfirmInput(e.target.value)}
                  placeholder="prenom.nom@exemple.fr"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                >
                  Valider la connexion
                </button>
              </div>
            </form>
          )}

          {/* Bannière si arrivé via un lien d'invitation administrateur */}
          {pendingInvite && (
            <div className="rounded-xl border border-[#3DB166]/40 bg-[#EDF8F1] p-4 text-xs sm:text-sm text-[#163822]">
              <p className="font-semibold">Invitation de création de compte détectée</p>
              <p className="mt-0.5 text-[#1F5332]">
                Votre accès est pré-configuré pour <span className="font-mono font-semibold">{pendingInvite.email}</span>. Choisissez votre mot de passe ci-dessous pour activer immédiatement votre espace.
              </p>
            </div>
          )}

          {/* Précision sur les comptes préinscrits et la création de compte */}
          {!pendingInvite && (
            <div className="rounded-xl border border-[#192F59]/15 bg-[#F8FAFC] p-4 text-xs text-slate-700 space-y-2">
              <p className="font-semibold text-[#192F59]">
                Première connexion : qui est déjà préinscrit ?
              </p>
              <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
                <li>
                  <span className="font-semibold text-slate-900">Déjà préinscrits</span> (élèves avec e-mail saisi ou importé depuis Pronote, professeurs et coordinateurs ajoutés par l’établissement) : votre profil et vos droits sont déjà prêts.
                  <span className="block text-slate-600 mt-0.5">
                    • Avec une adresse <span className="font-medium">Google / Gmail</span> : cliquez directement sur <span className="font-medium">« Continuer avec Google »</span> (aucun mot de passe à créer).
                    <br />
                    • Sans compte Google : cliquez une première fois sur <span className="font-medium">« Créer un compte »</span> (ou sur le lien reçu par e-mail) avec cette même adresse e-mail pour choisir votre mot de passe.
                  </span>
                </li>
                <li>
                  <span className="font-semibold text-slate-900">Non encore préinscrits</span> : créez votre compte dans <span className="font-medium">« Créer un compte »</span> (ou via Google), puis demandez à votre professeur référent ou au coordinateur de rattacher votre adresse e-mail pour activer votre accès.
                </li>
              </ul>
            </div>
          )}

          {/* Onglets Connexion / Création de compte / Mot de passe oublié */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setTab('login')}
              className={`flex-1 sm:flex-none px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'login' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => setTab('register')}
              className={`flex-1 sm:flex-none px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'register' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Créer un compte
            </button>
            <button
              type="button"
              onClick={() => setTab('reset')}
              className={`flex-1 sm:flex-none px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'reset' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mot de passe oublié
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
            {/* Formulaire Adresse e-mail / Mot de passe */}
            <div className="md:col-span-3">
              {tab === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Adresse e-mail *
                    </label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="prenom.nom@exemple.fr"
                        className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 text-sm focus:border-[#3DB166] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-slate-700">Mot de passe *</label>
                      <button
                        type="button"
                        onClick={() => setTab('reset')}
                        className="text-xs font-medium text-[#27874B] hover:underline"
                      >
                        Mot de passe oublié ?
                      </button>
                    </div>
                    <div className="relative">
                      <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-slate-300 pl-9 pr-10 py-2.5 text-sm focus:border-[#3DB166] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                        aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#192F59] px-5 py-3 text-sm font-semibold text-white hover:bg-[#162A50] disabled:opacity-60 transition-colors"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>{busy ? 'Connexion en cours…' : 'Se connecter'}</span>
                  </button>
                </form>
              )}

              {tab === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Prénom *</label>
                      <input
                        type="text"
                        required
                        value={prenom}
                        onChange={(e) => setPrenom(e.target.value)}
                        placeholder="Ex. Lucas"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3DB166] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Nom *</label>
                      <input
                        type="text"
                        required
                        value={nom}
                        onChange={(e) => setNom(e.target.value)}
                        placeholder="Ex. Martin"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3DB166] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Adresse e-mail *
                    </label>
                    <input
                      type="email"
                      required
                      readOnly={Boolean(pendingInvite)}
                      autoComplete="email"
                      value={pendingInvite ? pendingInvite.email : email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="prenom.nom@exemple.fr"
                      className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3DB166] focus:outline-none ${
                        pendingInvite ? 'bg-slate-100 text-slate-600' : ''
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Mot de passe (min. 6 car.) *
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3DB166] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Confirmer le mot de passe *
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3DB166] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#27874B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1F723E] disabled:opacity-60 transition-colors"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {busy
                        ? 'Création du compte…'
                        : pendingInvite
                        ? 'Activer mon compte'
                        : 'Créer mon compte'}
                    </span>
                  </button>
                </form>
              )}

              {tab === 'reset' && (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Saisissez votre adresse email pour recevoir un lien de réinitialisation de votre mot de passe.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Adresse e-mail *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="prenom.nom@exemple.fr"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-[#3DB166] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#192F59] px-5 py-3 text-sm font-semibold text-white hover:bg-[#162A50] disabled:opacity-60 transition-colors"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>{busy ? 'Envoi en cours…' : 'Envoyer le lien de réinitialisation'}</span>
                  </button>
                </form>
              )}
            </div>

            {/* Connexion Google en alternative */}
            <div className="md:col-span-2 md:border-l md:border-slate-100 md:pl-6 flex flex-col justify-between space-y-4">
              <div className="rounded-xl bg-[#EEF3FA] border border-[#192F59]/15 p-4 text-xs text-slate-700 leading-relaxed">
                Connexion en un clic avec votre compte Google (aucun mot de passe à créer si votre adresse Gmail/Google est déjà préinscrite).
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors shadow-sm"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>Continuer avec Google</span>
              </button>
            </div>
          </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-9 w-9 rounded-lg bg-[#EEF3FA] text-[#192F59] flex items-center justify-center mb-2.5">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">Espace Élève</h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Dépôt du CV et de la lettre de motivation, suivi des retours professeurs et gestion des demandes.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-9 w-9 rounded-lg bg-[#EDF8F1] text-[#27874B] flex items-center justify-center mb-2.5">
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">Équipe pédagogique</h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Tableau de bord par classe, feux tricolores, alertes de relance, import CSV Pronote et validation.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-9 w-9 rounded-lg bg-[#EEF3FA] text-[#192F59] flex items-center justify-center mb-2.5">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">Accès sécurisé &amp; RGPD</h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Données hébergées en Europe (<span className="font-mono">europe-west2</span>), accès strictement cloisonné par rôle.
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Aucune note, absence, donnée de santé ni convention de stage n’est stockée dans cette application.</span>
        </p>
      </div>
    </div>
  );
};
