import React, { useEffect, useState } from 'react';
import { Check, Copy, Globe, KeyRound, Link2, Mail, RefreshCw, Send, X } from 'lucide-react';
import { roleLabel, useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { INVITE_SENDER_EMAIL } from '../services/firebase';
import { RoleUtilisateur } from '../types';
import {
  getDefaultPublicAppBaseUrl,
  getPublicAppBaseUrl,
  PUBLIC_APP_URL_STORAGE_KEY,
} from '../utils/helpers';

export interface InviteTarget {
  email: string;
  role: RoleUtilisateur;
  nom?: string;
  prenom?: string;
  eleveId?: string;
  classeIdsGerees?: string[];
}

interface InviteLinkModalProps {
  target: InviteTarget | null;
  onClose: () => void;
}

export const InviteLinkModal: React.FC<InviteLinkModalProps> = ({ target, onClose }) => {
  const { currentUser, refreshState, notify } = useApp();
  const [inviteToken, setInviteToken] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState(() => getPublicAppBaseUrl());
  const [showBaseUrlEdit, setShowBaseUrlEdit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendingEmailLink, setSendingEmailLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const normalizedBaseUrl =
    /^https?:\/\//i.test(baseUrlInput.trim())
      ? baseUrlInput.trim().replace(/\/+$/, '')
      : getPublicAppBaseUrl();

  const inviteUrl =
    inviteToken && target
      ? `${normalizedBaseUrl}/?invite=${encodeURIComponent(inviteToken)}&email=${encodeURIComponent(target.email.trim().toLowerCase())}`
      : '';

  const generateLink = async (t: InviteTarget) => {
    if (!currentUser) return;
    setLoading(true);
    setErrorMsg('');
    setCopied(false);
    try {
      const res = await dataService.createAccountInviteLink(
        { ...t, baseUrl: normalizedBaseUrl },
        currentUser.id
      );
      setInviteToken(res.token);
      await refreshState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de générer le lien.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (target) {
      setInviteToken('');
      generateLink(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.email, target?.eleveId, target?.role]);

  if (!target || !currentUser) return null;

  const fullName = `${target.prenom ?? ''} ${target.nom ?? ''}`.trim() || target.email;

  const handleSaveBaseUrl = (nextUrl: string) => {
    const clean = nextUrl.trim().replace(/\/+$/, '');
    try {
      if (!clean || clean === getDefaultPublicAppBaseUrl()) {
        window.localStorage.removeItem(PUBLIC_APP_URL_STORAGE_KEY);
        setBaseUrlInput(getDefaultPublicAppBaseUrl());
      } else {
        if (!/^https?:\/\//i.test(clean)) {
          notify('L’adresse doit commencer par https:// ou http://.', 'error');
          return;
        }
        window.localStorage.setItem(PUBLIC_APP_URL_STORAGE_KEY, clean);
        setBaseUrlInput(clean);
      }
      setShowBaseUrlEdit(false);
      notify('Adresse publique du lien mise à jour.', 'success');
    } catch {
      setShowBaseUrlEdit(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      notify('Lien de création de compte copié dans le presse-papiers.', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      notify('Copie automatique bloquée : sélectionnez le lien manuellement.', 'error');
    }
  };

  const recipientEmail = target.email.trim().toLowerCase();
  const roleDisplay = roleLabel(target.role);
  const rawSubject = `LPO Jules Verne – Création de votre compte Suivi des Stages (${roleDisplay})`;
  const rawBody =
    `Bonjour${fullName ? ` ${fullName}` : ''},\n\n` +
    `Votre accès (${roleDisplay}) a été pré-inscrit sur la plateforme de suivi des recherches de stage du LPO Jules Verne.\n\n` +
    `Pour créer votre compte avec votre mot de passe (ou vous connecter via Google), cliquez sur le lien personnel ci-dessous :\n` +
    `${inviteUrl}\n\n` +
    `Adresse e-mail de connexion : ${recipientEmail}\n` +
    `Messagerie de contact / réponse : ${INVITE_SENDER_EMAIL}\n\n` +
    `Cordialement,\nAdministration Suivi des Stages – LPO Jules Verne (${INVITE_SENDER_EMAIL})`;

  const mailtoSubject = encodeURIComponent(rawSubject);
  const mailtoBody = encodeURIComponent(rawBody);
  const mailtoHref = `mailto:${encodeURIComponent(recipientEmail)}?from=${encodeURIComponent(
    INVITE_SENDER_EMAIL
  )}&reply-to=${encodeURIComponent(INVITE_SENDER_EMAIL)}&subject=${mailtoSubject}&body=${mailtoBody}`;
  const gmailComposeHref = `https://mail.google.com/mail/?view=cm&fs=1&authuser=${encodeURIComponent(
    INVITE_SENDER_EMAIL
  )}&to=${encodeURIComponent(recipientEmail)}&su=${mailtoSubject}&body=${mailtoBody}`;

  const handleSendFirebaseEmailLink = async () => {
    setSendingEmailLink(true);
    try {
      const continueUrl = `${normalizedBaseUrl}/?email=${encodeURIComponent(target.email.trim().toLowerCase())}&setupPassword=1`;
      await dataService.sendFirebaseEmailSignInLink(target.email, continueUrl, currentUser.id);
      await refreshState();
      notify(`Lien de connexion Firebase envoyé par email à ${target.email}.`, 'success');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        notify(
          'Activez « Lien par e-mail (connexion sans mot de passe) » dans la console Firebase (Authentication → Sign-in method) ou utilisez le lien copiable / bouton messagerie ci-dessus.',
          'error'
        );
      } else {
        notify(
          err instanceof Error
            ? `Envoi Firebase impossible (${err.message}). Utilisez le lien copiable ci-dessus.`
            : 'Erreur lors de l’envoi.',
          'error'
        );
      }
    } finally {
      setSendingEmailLink(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="h-5 w-5 text-[#192F59] shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-semibold text-[#192F59] truncate">
              Lien de création de compte
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
            <p className="font-semibold text-slate-900">{fullName}</p>
            <p className="text-slate-600 font-mono break-all">
              {target.email} · {roleLabel(target.role)}
            </p>
          </div>

          {errorMsg ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
              {errorMsg}
            </div>
          ) : loading ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Génération du lien personnel sécurisé…
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Lien personnel d’activation (usage unique, à transmettre à l’utilisateur)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#192F59] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#162A50] shrink-0"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copié' : 'Copier'}</span>
                  </button>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  En ouvrant ce lien, l’utilisateur pourra définir directement son mot de passe pour créer son compte et accéder à son espace activé.
                </p>
              </div>

              <div
                className={`rounded-lg border p-3 text-xs space-y-2 ${
                  /^https:\/\/ais-pre-/i.test(normalizedBaseUrl)
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : 'border-[#192F59]/15 bg-[#EEF3FA] text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#192F59]">
                    <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Adresse publique utilisée</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBaseUrlEdit((v) => !v)}
                    className="text-xs font-medium text-[#27874B] hover:underline"
                  >
                    {showBaseUrlEdit ? 'Fermer' : 'Modifier l’URL'}
                  </button>
                </div>
                <p className="font-mono text-[11px] break-all rounded bg-white/80 px-2 py-1 border border-slate-200/80 text-slate-800">
                  {normalizedBaseUrl}
                </p>
                {/^https:\/\/ais-pre-/i.test(normalizedBaseUrl) ? (
                  <div className="text-[11px] text-amber-900 leading-relaxed space-y-1">
                    <p>
                      <strong>Attention :</strong> l’adresse <code className="font-mono">ais-pre-…</code> renvoie une erreur{' '}
                      <strong>404 (Page not found)</strong> tant que l’application n’est pas déployée sur Cloud Run.
                    </p>
                    <p>
                      Pour que le lien fonctionne chez les élèves : déployez d’abord l’application (bouton{' '}
                      <strong>Deploy</strong> en haut à droite d’AI Studio), puis ouvrez l’application depuis cette URL
                      déployée ou collez-la via <strong>« Modifier l’URL »</strong> (et ajoutez ce domaine dans Firebase
                      Authentication → Domaines autorisés).
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Assurez-vous que ce domaine est bien accessible publiquement et autorisé dans la console Firebase
                    (Authentication → Paramètres → Domaines autorisés).
                  </p>
                )}
                {showBaseUrlEdit && (
                  <div className="pt-1 space-y-2">
                    <input
                      type="url"
                      value={baseUrlInput}
                      onChange={(e) => setBaseUrlInput(e.target.value)}
                      placeholder="https://votre-app-deployee.run.app"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveBaseUrl(baseUrlInput)}
                        className="rounded-lg bg-[#192F59] px-3 py-1 text-xs font-medium text-white hover:bg-[#162A50]"
                      >
                        Appliquer cette URL
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveBaseUrl('')}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Réinitialiser par défaut
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#192F59]" aria-hidden="true" />
                  <span>Messagerie d’envoi :</span>
                </span>
                <span className="font-mono font-semibold text-[#192F59]">{INVITE_SENDER_EMAIL}</span>
              </div>

              <div className="space-y-2 pt-1">
                <a
                  href={gmailComposeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#162A50]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Envoyer via Gmail ({INVITE_SENDER_EMAIL})</span>
                </a>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={mailtoHref}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Mail className="h-4 w-4 text-[#27874B]" aria-hidden="true" />
                    <span>Envoyer via ma messagerie</span>
                  </a>

                  <button
                    type="button"
                    disabled={sendingEmailLink}
                    onClick={handleSendFirebaseEmailLink}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#27874B] px-3.5 py-2.5 text-xs font-medium text-white hover:bg-[#1F723E] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {sendingEmailLink ? 'Envoi Firebase…' : 'Envoyer par lien Firebase'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Jeton à usage unique
                </span>
                <button
                  type="button"
                  onClick={() => generateLink(target)}
                  className="inline-flex items-center gap-1 font-medium text-[#27874B] hover:underline"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Régénérer</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div className="px-4 py-3 sm:px-6 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
