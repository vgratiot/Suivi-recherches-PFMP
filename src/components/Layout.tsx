import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  FileText,
  FolderUp,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { roleLabel, useApp } from '../context/AppContext';
import { ScreenId } from '../types';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Array<'eleve' | 'professeur' | 'coordinateur' | 'admin'>;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'tableau_de_bord',
    label: 'Tableau de bord',
    icon: LayoutDashboard,
    roles: ['professeur', 'coordinateur', 'admin'],
  },
  {
    id: 'eleves',
    label: 'Liste des élèves',
    icon: Users,
    roles: ['professeur', 'coordinateur', 'admin'],
  },
  {
    id: 'fiche_eleve',
    label: 'Ma fiche élève',
    icon: UserCheck,
    roles: ['eleve'],
  },
  {
    id: 'documents',
    label: 'Documents',
    icon: FileText,
    roles: ['eleve', 'professeur', 'coordinateur', 'admin'],
  },
  {
    id: 'demandes',
    label: 'Demandes de stage',
    icon: Briefcase,
    roles: ['eleve', 'professeur', 'coordinateur', 'admin'],
  },
  {
    id: 'import_pronote',
    label: 'Import Pronote',
    icon: FolderUp,
    roles: ['professeur', 'coordinateur', 'admin'],
  },
  {
    id: 'ressources',
    label: 'Ressources',
    icon: BookOpen,
    roles: ['eleve', 'professeur', 'coordinateur', 'admin'],
  },
  {
    id: 'statistiques',
    label: 'Statistiques',
    icon: BarChart3,
    roles: ['professeur', 'coordinateur', 'admin'],
  },
  {
    id: 'administration',
    label: 'Administration',
    icon: Settings,
    roles: ['coordinateur', 'admin'],
  },
  {
    id: 'confidentialite',
    label: 'Confidentialité',
    icon: ShieldCheck,
    roles: ['eleve', 'professeur', 'coordinateur', 'admin'],
  },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    activeScreen,
    navigate,
    currentEleve,
    signOut,
    needsPasswordSetup,
    dismissPasswordSetup,
    updateMyPassword,
    notify,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  if (!currentUser) {
    return <>{children}</>;
  }

  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(currentUser.role));
  const passwordModalOpen = showPasswordModal || needsPasswordSetup;

  const handleNav = (id: ScreenId) => {
    setMobileMenuOpen(false);
    if (id === 'fiche_eleve' && currentUser.role === 'eleve' && currentEleve) {
      navigate('fiche_eleve', currentEleve.id);
    } else {
      navigate(id);
    }
  };

  const closePasswordModal = () => {
    setShowPasswordModal(false);
    dismissPasswordSetup();
    setNewPassword('');
    setConfirmNewPassword('');
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      notify('Le mot de passe doit contenir au moins 6 caractères.', 'error');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      notify('Les deux mots de passe ne correspondent pas.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      await updateMyPassword(newPassword);
      closePasswordModal();
    } catch {
      // Erreur notifiée par AppContext
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#161616] overflow-x-hidden">
      <div className="flex flex-1 min-h-0">
        {/* Navigation latérale sur ordinateur */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
          <div className="px-4 py-4 bg-[#192F59] text-white border-b-2 border-[#3DB166]">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/images_9499f161.jpeg"
                alt="Logo LPO Jules Verne"
                className="h-11 w-11 rounded-lg object-contain bg-white p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-white truncate">
                  LPO Jules Verne
                </p>
                <p className="text-xs text-[#94A8D1] truncate">Suivi des Stages · CAP &amp; Bac Pro</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigation principale">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeScreen === item.id ||
                (item.id === 'eleves' && activeScreen === 'fiche_eleve' && currentUser.role !== 'eleve');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                    isActive
                      ? 'bg-[#192F59] text-white'
                      : 'text-slate-700 hover:bg-[#EEF3FA] hover:text-[#192F59]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#50BD77]' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compte connecté + mot de passe + déconnexion */}
          <div className="p-4 border-t border-slate-200 bg-[#F5F6F8]/80 space-y-2">
            <div className="mb-2">
              <p className="text-xs text-slate-500">Compte connecté</p>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {currentUser.prenom} {currentUser.nom}
              </p>
              <p className="text-xs font-semibold text-[#27874B]">{roleLabel(currentUser.role)}</p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">{currentUser.email}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mot de passe</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          </div>
        </aside>

        {/* Contenu principal + header mobile */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header mobile / tablette */}
          <header className="lg:hidden sticky top-0 z-30 bg-[#192F59] text-white border-b-2 border-[#3DB166] px-3 py-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/10"
                aria-label="Ouvrir le menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <img
                src="/assets/aistudio/images_9499f161.jpeg"
                alt="Logo LPO Jules Verne"
                className="h-8 w-8 rounded-md object-contain bg-white p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <span className="font-display font-bold text-sm text-white whitespace-nowrap truncate block leading-tight">
                  LPO Jules Verne
                </span>
                <span className="text-[11px] text-[#94A8D1] whitespace-nowrap truncate hidden sm:block leading-tight">
                  Suivi des Stages
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={signOut}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/25 bg-white/10 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              title="Se déconnecter"
            >
              <span>{roleLabel(currentUser.role)}</span>
              <LogOut className="h-3.5 w-3.5 text-[#50BD77]" aria-hidden="true" />
            </button>
          </header>

          {/* Menu tiroir mobile */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div
                className="fixed inset-0 bg-slate-900/50"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
                <div className="px-4 py-4 bg-[#192F59] text-white border-b-2 border-[#3DB166] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src="/assets/aistudio/images_9499f161.jpeg"
                      alt="Logo LPO Jules Verne"
                      className="h-10 w-10 rounded-lg object-contain bg-white p-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-white truncate">LPO Jules Verne</p>
                      <p className="text-xs text-[#94A8D1] truncate">
                        {currentUser.prenom} {currentUser.nom} · {roleLabel(currentUser.role)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
                    aria-label="Fermer le menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
                  {visibleNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeScreen === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-left ${
                          isActive
                            ? 'bg-[#192F59] text-white'
                            : 'text-slate-700 hover:bg-[#EEF3FA] hover:text-[#192F59]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#50BD77]' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                <div className="p-4 border-t border-slate-200 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setShowPasswordModal(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
                  >
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>Définir / modifier mon mot de passe</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOut();
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#192F59] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#162A50]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Se déconnecter</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Zone de contenu */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>

      {/* Modale définir / modifier mot de passe */}
      {passwordModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-semibold text-[#192F59]">
                {needsPasswordSetup ? 'Définir votre mot de passe' : 'Mot de passe de connexion'}
              </h2>
              <button
                type="button"
                onClick={closePasswordModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Définissez un mot de passe pour vous connecter avec votre email (<span className="font-mono">{currentUser.email}</span>) sans passer par Google.
            </p>
            <form onSubmit={handleSavePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nouveau mot de passe (min. 6 caractères)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Confirmer le mot de passe
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closePasswordModal}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {needsPasswordSetup ? 'Plus tard' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="rounded-lg bg-[#192F59] px-4 py-2 text-xs font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                >
                  {savingPwd ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
