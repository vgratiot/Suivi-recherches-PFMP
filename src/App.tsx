/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { Clock, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { INVITE_SENDER_EMAIL } from './services/firebase';
import { AdministrationScreen } from './screens/AdministrationScreen';
import { ConfidentialiteScreen } from './screens/ConfidentialiteScreen';
import { ConnexionScreen } from './screens/ConnexionScreen';
import { DemandesScreen } from './screens/DemandesScreen';
import { DocumentsScreen } from './screens/DocumentsScreen';
import { FicheEleveScreen } from './screens/FicheEleveScreen';
import { ImportPronoteScreen } from './screens/ImportPronoteScreen';
import { ListeElevesScreen } from './screens/ListeElevesScreen';
import { RessourcesScreen } from './screens/RessourcesScreen';
import { StatistiquesScreen } from './screens/StatistiquesScreen';
import { TableauDeBordScreen } from './screens/TableauDeBordScreen';

const EmailVerificationScreen: React.FC = () => {
  const { firebaseUser, resendVerificationEmail, refreshEmailVerification, signOut } = useApp();
  const [busy, setBusy] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5 text-center">
        <img
          src="/assets/aistudio/images_9499f161.jpeg"
          alt="Logo LPO Jules Verne"
          className="h-16 w-16 mx-auto rounded-xl object-contain bg-white border border-slate-200 p-1"
        />
        <div className="mx-auto h-12 w-12 rounded-full bg-[#EDF8F1] text-[#27874B] flex items-center justify-center">
          <MailCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-[#192F59]">
            Vérifiez votre adresse email
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Un email de confirmation vient d’être envoyé à{' '}
            <span className="font-mono font-medium text-slate-800">{firebaseUser?.email}</span>.
            Cliquez sur le lien contenu dans cet email puis revenez ici.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await refreshEmailVerification();
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>J’ai vérifié mon email</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await resendVerificationEmail();
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <span>Renvoyer l’email</span>
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const PendingActivationScreen: React.FC = () => {
  const { currentUser, signOut } = useApp();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5 text-center">
        <img
          src="/assets/aistudio/images_9499f161.jpeg"
          alt="Logo LPO Jules Verne"
          className="h-16 w-16 mx-auto rounded-xl object-contain bg-white border border-slate-200 p-1"
        />
        <div className="mx-auto h-12 w-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
          <Clock className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-[#192F59]">
            Compte en attente d’activation
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Votre compte (<span className="font-mono font-medium text-slate-800">{currentUser?.email}</span>) est bien enregistré auprès du <strong>LPO Jules Verne</strong>, mais n’a pas encore été rattaché à une classe ou activé par l’équipe pédagogique.
          </p>
          <p className="text-xs text-slate-500">
            Veuillez contacter votre professeur référent ou l’administration des stages (
            <span className="font-mono text-slate-700">{INVITE_SENDER_EMAIL}</span>) pour activer votre accès.
          </p>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Se déconnecter</span>
        </button>
      </div>
    </div>
  );
};

const ScreenRouter: React.FC = () => {
  const { authReady, firebaseUser, loadingData, needsEmailVerification, currentUser, activeScreen } = useApp();

  if (!authReady || (firebaseUser && loadingData)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 gap-4">
        <img
          src="/assets/aistudio/images_9499f161.jpeg"
          alt="Logo LPO Jules Verne"
          className="h-14 w-14 rounded-xl object-contain bg-white border border-slate-200 p-1"
        />
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#192F59] border-t-transparent" />
        <p className="text-sm text-slate-600">Chargement de votre espace LPO Jules Verne…</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <ConnexionScreen />;
  }

  if (needsEmailVerification) {
    return <EmailVerificationScreen />;
  }

  if (!currentUser) {
    return <ConnexionScreen />;
  }

  if (currentUser.statut !== 'actif') {
    return <PendingActivationScreen />;
  }

  const isEleve = currentUser.role === 'eleve';

  const renderScreen = () => {
    switch (activeScreen) {
      case 'connexion':
        return isEleve ? <FicheEleveScreen /> : <TableauDeBordScreen />;
      case 'tableau_de_bord':
        return isEleve ? <FicheEleveScreen /> : <TableauDeBordScreen />;
      case 'eleves':
        return isEleve ? <FicheEleveScreen /> : <ListeElevesScreen />;
      case 'fiche_eleve':
        return <FicheEleveScreen />;
      case 'documents':
        return <DocumentsScreen />;
      case 'demandes':
        return <DemandesScreen />;
      case 'import_pronote':
        return isEleve ? <FicheEleveScreen /> : <ImportPronoteScreen />;
      case 'ressources':
        return <RessourcesScreen />;
      case 'statistiques':
        return isEleve ? <FicheEleveScreen /> : <StatistiquesScreen />;
      case 'administration':
        return currentUser.role === 'coordinateur' || currentUser.role === 'admin' ? (
          <AdministrationScreen />
        ) : isEleve ? (
          <FicheEleveScreen />
        ) : (
          <TableauDeBordScreen />
        );
      case 'confidentialite':
        return <ConfidentialiteScreen />;
      default:
        return isEleve ? <FicheEleveScreen /> : <TableauDeBordScreen />;
    }
  };

  return <Layout>{renderScreen()}</Layout>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <ScreenRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
