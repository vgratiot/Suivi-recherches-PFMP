export type RoleUtilisateur = 'eleve' | 'professeur' | 'coordinateur' | 'admin';

export type StatutUtilisateur = 'actif' | 'inactif';

export type ModeAuthentification = 'local' | 'ENT' | 'google';

export interface Utilisateur {
  id: string;
  uid?: string;
  identifiant: string;
  role: RoleUtilisateur;
  nom: string;
  prenom: string;
  email: string;
  statut: StatutUtilisateur;
  modeAuthentification: ModeAuthentification;
  classeIdsGerees?: string[]; // Pour les professeurs référents
  eleveId?: string; // Rattaché à un dossier élève lors de la pré-inscription / liaison
  inviteToken?: string;
}

export interface Preinscription {
  id: string;
  email: string;
  role: RoleUtilisateur;
  nom?: string;
  prenom?: string;
  eleveId?: string;
  classeIdsGerees?: string[];
  inviteToken?: string;
  inviteSentAt?: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: RoleUtilisateur;
  nom?: string;
  prenom?: string;
  eleveId?: string;
  classeIdsGerees?: string[];
  createdBy: string;
}

export type NiveauClasse = 'CAP' | 'Bac Pro';

export interface Classe {
  id: string;
  nom: string;
  niveau: NiveauClasse;
  anneeScolaire: string;
  dateDebutStage: string; // Format YYYY-MM-DD pour calcul alerte < 21 jours
  professeurReferentId?: string;
}

export interface Groupe {
  id: string;
  nom: string;
  classeId: string;
  dateDebutStage?: string; // Format YYYY-MM-DD (optionnel, surcharge la date de la classe)
  professeurReferentId?: string;
}

export type StatutEleve = 'actif' | 'archive';

export interface Eleve {
  id: string;
  utilisateurId: string;
  ownerUid?: string;
  ownerEmail?: string;
  classeId: string;
  groupeIds: string[];
  identifiantPronote: string;
  dateNaissance: string; // YYYY-MM-DD
  projetProfessionnel: string;
  professeurReferentId: string;
  statut: StatutEleve;
  dateArchivage?: string;
  dateDebutStage?: string; // Format YYYY-MM-DD (optionnel, surcharge groupe et classe)
}

export type TypeDocument = 'CV' | 'Lettre de motivation' | 'Document réponse';

export type StatutDocument = 'À produire' | 'Déposé' | 'À corriger' | 'Validé';

export interface VersionDocument {
  version: number;
  nomFichier: string;
  fileKey?: string;
  mimeType?: string;
  taille?: number;
  dateDepot: string;
  statut: StatutDocument;
  commentaire?: string;
}

export interface DocumentRecherche {
  id: string;
  eleveId: string;
  ownerUid?: string;
  ownerEmail?: string;
  type: TypeDocument;
  statut: StatutDocument;
  version: number;
  nomFichier: string;
  fileKey?: string;
  mimeType?: string;
  taille?: number;
  commentaire: string;
  dateDepot: string;
  historiqueVersions: VersionDocument[];
}

export interface FichierJoint {
  id: string;
  eleveId: string;
  ownerUid: string;
  ownerEmail: string;
  fileName: string;
  mimeType: string;
  size: number;
  base64: string;
}

export type StatutDemande =
  | 'À contacter'
  | 'Candidature envoyée'
  | 'Relance à faire'
  | 'Entretien'
  | 'Accord obtenu'
  | 'Refus'
  | 'Stage confirmé';

export type MoyenContact = 'Email' | 'Téléphone' | 'Sur place' | 'Courrier';

export interface EchangeDemande {
  id: string;
  date: string;
  note: string;
}

export interface DemandeStage {
  id: string;
  eleveId: string;
  ownerUid?: string;
  ownerEmail?: string;
  entrepriseNom: string;
  entrepriseCommune: string;
  entrepriseContact: string;
  statut: StatutDemande;
  dateEnvoi: string;
  dateRelance: string;
  moyenUtilise?: MoyenContact;
  dateEntretien?: string;
  resultat: string;
  historiqueEchanges?: EchangeDemande[];
}

export interface HistoriqueClasse {
  id: string;
  eleveId: string;
  ownerUid?: string;
  ownerEmail?: string;
  ancienneClasseId: string;
  nouvelleClasseId: string;
  dateEffet: string;
  auteur: string;
  commentaire?: string;
}

export type TypeActionJournal =
  | 'IMPORT_PRONOTE'
  | 'ANNULATION_IMPORT'
  | 'CHANGEMENT_CLASSE'
  | 'VALIDATION_DOCUMENT'
  | 'DEPOT_DOCUMENT'
  | 'SUPPRESSION_ARCHIVAGE'
  | 'EXPORT_DONNEES'
  | 'IMPORT_SAUVEGARDE'
  | 'REINITIALISATION'
  | 'GESTION_COMPTE'
  | 'ENVOI_LIEN_CONNEXION'
  | 'GESTION_CLASSE'
  | 'GESTION_DEMANDE';

export interface JournalAction {
  id: string;
  utilisateurId: string;
  action: TypeActionJournal;
  date: string;
  details: string;
  importBatchId?: string;
  annule?: boolean;
}

export interface ImportMappingPronote {
  nom: string;
  prenom: string;
  classe: string;
  groupe: string;
  dateNaissance: string;
  identifiantPronote: string;
  email?: string;
}

export interface ImportBatchSnapshot {
  id: string;
  date: string;
  createdEleveIds: string[];
  createdUserIds: string[];
  createdClasseIds: string[];
  createdGroupeIds: string[];
  updatedElevesBefore: Eleve[];
}

export interface AppDatabaseState {
  version: number;
  utilisateurs: Utilisateur[];
  preinscriptions?: Preinscription[];
  eleves: Eleve[];
  classes: Classe[];
  groupes: Groupe[];
  documents: DocumentRecherche[];
  demandes: DemandeStage[];
  historiqueClasses: HistoriqueClasse[];
  journal: JournalAction[];
  importMapping?: ImportMappingPronote;
  importSnapshots?: ImportBatchSnapshot[];
}

export interface ExportBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  appKey: string;
  data: AppDatabaseState;
  fichiers?: Array<{
    fileKey: string;
    fileName: string;
    mimeType: string;
    size: number;
    base64: string;
  }>;
}

export type FeuTricolore = 'vert' | 'orange' | 'rouge';

export type ScreenId =
  | 'connexion'
  | 'tableau_de_bord'
  | 'eleves'
  | 'fiche_eleve'
  | 'documents'
  | 'demandes'
  | 'import_pronote'
  | 'ressources'
  | 'administration'
  | 'statistiques'
  | 'confidentialite';
