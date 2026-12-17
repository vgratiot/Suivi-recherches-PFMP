import { RoleUtilisateur } from '../types';

export interface UserGuideSection {
  titre: string;
  description?: string;
  etapes: Array<{
    titre: string;
    detail: string;
  }>;
}

export interface UserGuideDefinition {
  role: RoleUtilisateur;
  titre: string;
  sousTitre: string;
  resume: string;
  prerequisConnexion: string;
  sections: UserGuideSection[];
  rappelsImportants: string[];
}

export const USER_GUIDES: Record<RoleUtilisateur, UserGuideDefinition> = {
  eleve: {
    role: 'eleve',
    titre: 'Notice d’utilisation — Élève',
    sousTitre: 'Préparer ses documents, enregistrer ses démarches et suivre ses relances de stage',
    resume:
      'Cette notice accompagne les élèves de CAP et Bac Pro du LPO Jules Verne dans leur recherche de stage : activation du compte, dépôt du CV et de la lettre de motivation, suivi des demandes en entreprise et préparation des entretiens.',
    prerequisConnexion:
      'Utilisez l’adresse e-mail communiquée à votre professeur référent ou importée depuis Pronote. Si vous disposez d’une adresse Google/Gmail préinscrite, cliquez directement sur « Continuer avec Google ». Sinon, ouvrez le lien d’activation reçu par e-mail (expédié via admin.suivi.stages@gmail.com) ou cliquez une première fois sur « Créer un compte » avec cette même adresse.',
    sections: [
      {
        titre: '1. Première connexion et activation de votre espace',
        description: 'Accès sécurisé personnel (vous ne voyez que votre propre dossier).',
        etapes: [
          {
            titre: 'Se connecter avec Google ou créer son mot de passe',
            detail:
              'Sur l’écran d’accueil, choisissez « Continuer avec Google » si votre adresse préinscrite est un compte Google/Gmail. Dans le cas contraire, utilisez le lien personnel reçu par e-mail ou l’onglet « Créer un compte », puis validez l’e-mail de confirmation reçu dans votre messagerie.',
          },
          {
            titre: 'Vérifier le rattachement du dossier',
            detail:
              'Si un message indique que votre compte est en attente d’activation, transmettez votre adresse e-mail à votre professeur référent ou à admin.suivi.stages@gmail.com afin qu’il la rattache à votre fiche élève.',
          },
        ],
      },
      {
        titre: '2. Consulter « Ma fiche élève » et la prochaine action prioritaire',
        description: 'Votre écran d’accueil dès l’ouverture de l’application.',
        etapes: [
          {
            titre: 'Lire le bandeau d’action prioritaire',
            detail:
              'En haut de votre fiche, un encadré met en avant votre prochaine action à réaliser et sa date limite (par exemple : relancer une entreprise avant telle date, déposer ou corriger un document, préparer un entretien).',
          },
          {
            titre: 'Mettre à jour votre projet professionnel',
            detail:
              'Vérifiez votre classe, votre groupe, le nom de votre professeur référent et votre date de début de stage. Vous pouvez modifier à tout moment votre projet professionnel via le bouton « Modifier ».',
          },
        ],
      },
      {
        titre: '3. Déposer et faire valider vos documents (« Documents »)',
        description: 'Trois pièces à préparer : CV, Lettre de motivation et Document réponse.',
        etapes: [
          {
            titre: 'Déposer un fichier (max. 700 Ko)',
            detail:
              'Dans l’onglet « Documents », cliquez sur déposer/remplacer pour le CV, la Lettre de motivation ou le Document réponse (format PDF, Word DOCX ou image, 700 Ko maximum). Le document passe alors au statut « Déposé ».',
          },
          {
            titre: 'Prendre en compte les retours du professeur',
            detail:
              'Si votre professeur passe le document en « À corriger », lisez attentivement son commentaire puis déposez une nouvelle version corrigée. Dès qu’il est conforme, le document passe en « Validé ». Toutes les versions précédentes restent consultables dans l’historique.',
          },
        ],
      },
      {
        titre: '4. Suivre vos recherches en entreprise (« Demandes de stage »)',
        description: 'Toutes vos candidatures centralisées au même endroit.',
        etapes: [
          {
            titre: 'Enregistrer chaque démarche',
            detail:
              'Ajoutez une demande dès que vous identifiez ou contactez une entreprise : nom de l’entreprise, commune, contact, moyen utilisé (Email, Téléphone, Sur place, Courrier), date d’envoi et résultat.',
          },
          {
            titre: 'Mettre à jour l’avancement et relancer sous 7 à 10 jours',
            detail:
              'Vous pouvez modifier les informations d’une demande (tant qu’elle n’est pas verrouillée en « Stage confirmé ») : passez-la de « À contacter » à « Candidature envoyée », puis « Relance à faire », « Entretien », « Accord obtenu » ou « Stage confirmé » (ou « Refus »). Au-delà de 10 jours sans réponse, l’application vous signale automatiquement de relancer.',
          },
        ],
      },
      {
        titre: '5. Exploiter les « Ressources » et gérer votre « Confidentialité »',
        etapes: [
          {
            titre: 'Fiches techniques, modèles et scripts',
            detail:
              'Consultez ou téléchargez les 7 fiches PDF d’aide à la recherche de stage, les modèles de CV (CAP / Bac Pro MP3D) et de lettre de motivation, ainsi que les trames de relance téléphonique et de préparation d’entretien.',
          },
          {
            titre: 'Exporter vos données personnelles (RGPD)',
            detail:
              'Depuis l’onglet « Confidentialité », vous pouvez télécharger à tout moment une copie complète de vos données accessibles au format JSON.',
          },
        ],
      },
    ],
    rappelsImportants: [
      'Ne déposez pas de fichiers dépassant 700 Ko (compressez vos PDF si besoin).',
      'Relancez chaque entreprise 7 à 10 jours après votre candidature en notant la date et le résultat dans la demande.',
      'En cas d’accord confirmé (« Stage confirmé »), la demande est verrouillée et votre professeur référent est immédiatement informé pour la suite administrative.',
    ],
  },

  professeur: {
    role: 'professeur',
    titre: 'Notice d’utilisation — Professeur',
    sousTitre: 'Piloter sa classe, valider les documents et suivre les relances des élèves',
    resume:
      'Cette notice présente les outils quotidiens de l’équipe enseignante : tableau de bord à l’ouverture, lecture des feux tricolores avec libellés d’action, validation des CV/lettres, suivi des demandes de stage, import CSV Pronote et statistiques.',
    prerequisConnexion:
      'Votre compte doit être préinscrit par un coordinateur ou un administrateur. Ouvrez le lien d’activation reçu par messagerie (via admin.suivi.stages@gmail.com) ou connectez-vous directement avec Google si votre adresse Google/Gmail a été enregistrée.',
    sections: [
      {
        titre: '1. Ouverture sur le « Tableau de bord »',
        description: 'Une vue synthétique immédiate de la situation de vos classes.',
        etapes: [
          {
            titre: 'Repérer les priorités du jour',
            detail:
              'À la connexion, vous accédez directement au Tableau de bord : nombre total d’élèves suivis, stages confirmés, élèves sans démarche, relances en retard (> 10 jours) et documents en attente de validation.',
          },
          {
            titre: 'Filtrer par classe ou accéder aux élèves ciblés',
            detail:
              'Cliquez sur une alerte ou sur un élève pour ouvrir immédiatement sa fiche complète et traiter son dossier.',
          },
        ],
      },
      {
        titre: '2. Lire les feux tricolores et gérer la « Liste des élèves »',
        description: 'Chaque feu tricolore affiche un libellé explicite indiquant l’action attendue.',
        etapes: [
          {
            titre: 'Comprendre les états des feux tricolores',
            detail:
              'Vert (« Stage confirmé » ou « Accord obtenu — à valider ») : stage trouvé ou validé. Orange (« En recherche » / « Candidature envoyée ») : démarches actives dans les délais. Rouge (« À relancer » ou « Aucune démarche ») : action requise auprès de l’élève ou relance entreprise à déclencher.',
          },
          {
            titre: 'Créer un élève et envoyer son lien d’activation',
            detail:
              'Depuis « Liste des élèves », créez manuellement un élève avec son e-mail puis cliquez sur « Lien compte » pour lui envoyer son lien personnel de création de compte par Gmail (admin.suivi.stages@gmail.com) ou messagerie.',
          },
        ],
      },
      {
        titre: '3. Accompagner un élève sur sa « Fiche élève » et valider ses « Documents »',
        etapes: [
          {
            titre: 'Mettre à jour les informations et la date de stage',
            detail:
              'Sur la fiche élève, modifiez au besoin le projet professionnel, l’e-mail de connexion, le professeur référent individuel ou une date de début de stage personnalisée (sinon héritée du groupe ou de la classe).',
          },
          {
            titre: 'Effectuer un changement de classe sans perte de données',
            detail:
              'Le bouton « Changer de classe » transfère l’élève vers sa nouvelle classe/groupe tout en conservant l’intégralité de ses documents, demandes de stage et historique de classes.',
          },
          {
            titre: 'Corriger ou valider CV, Lettre et Document réponse',
            detail:
              'Dans l’onglet « Documents », téléchargez la dernière version déposée, rédigez un commentaire pédagogique puis choisissez « À corriger » ou « Validé ».',
          },
        ],
      },
      {
        titre: '4. Suivre les « Demandes de stage » et les « Statistiques »',
        etapes: [
          {
            titre: 'Ajouter ou modifier une demande de stage pour un élève',
            detail:
              'Vous pouvez créer, modifier ou supprimer une demande sur la fiche d’un élève ou depuis l’écran « Demandes de stage » (filtrage par statut, retards > 10 jours, recherche par entreprise ou commune).',
          },
          {
            titre: 'Analyser les indicateurs de progression',
            detail:
              'L’onglet « Statistiques » synthétise les taux de placement par classe et le niveau d’avancement documentaire pour préparer les conseils de classe ou points d’étape.',
          },
        ],
      },
      {
        titre: '5. Importer une liste d’élèves depuis Pronote (« Import Pronote »)',
        etapes: [
          {
            titre: 'Charger et rapprocher un fichier CSV Pronote',
            detail:
              'Sélectionnez votre export CSV, associez les colonnes (identifiant Pronote, nom, prénom, classe, groupe, date de naissance, e-mail), vérifiez l’aperçu des créations et mises à jour puis validez l’import sans écraser les documents existants.',
          },
        ],
      },
    ],
    rappelsImportants: [
      'Un changement d’adresse e-mail sur la fiche d’un élève met automatiquement à jour sa pré-inscription et ses documents liés.',
      'Les élèves dont l’adresse e-mail est absente ne peuvent pas se connecter ; pensez à la renseigner avant d’envoyer un lien de création de compte.',
    ],
  },

  coordinateur: {
    role: 'coordinateur',
    titre: 'Notice d’utilisation — Coordinateur',
    sousTitre: 'Structurer les classes et groupes, pré-inscrire les équipes et superviser le suivi',
    resume:
      'En plus de toutes les fonctionnalités pédagogiques des professeurs, le coordinateur organise les classes et groupes de l’établissement, gère les pré-inscriptions des enseignants et supervise la cohérence des dossiers.',
    prerequisConnexion:
      'Votre compte est préinscrit avec le rôle « Coordinateur » par l’administrateur. Activez votre accès via le lien reçu (admin.suivi.stages@gmail.com) ou via « Continuer avec Google ».',
    sections: [
      {
        titre: '1. Vue globale et pilotage pédagogique',
        etapes: [
          {
            titre: 'Superviser toutes les classes depuis le Tableau de bord et les Statistiques',
            detail:
              'Dès l’ouverture, accédez aux indicateurs consolidés sur l’ensemble des filières CAP et Bac Pro pour identifier les classes nécessitant un accompagnement renforcé.',
          },
        ],
      },
      {
        titre: '2. Paramétrer les classes et groupes (« Administration » → « Classes & Groupes »)',
        etapes: [
          {
            titre: 'Créer et configurer les classes',
            detail:
              'Créez chaque classe (nom, niveau CAP ou Bac Pro, année scolaire, date de début de stage par défaut, professeur référent par défaut). Ces valeurs servent d’héritage automatique pour tous les élèves de la classe.',
          },
          {
            titre: 'Créer des groupes avec date ou référent spécifique',
            detail:
              'Créez des groupes rattachés à une classe. Vous pouvez attribuer un professeur référent et une date de début de stage propres au groupe (avec option d’application immédiate aux élèves déjà affectés).',
          },
        ],
      },
      {
        titre: '3. Gérer les utilisateurs et envoyer les liens (« Administration » → « Utilisateurs »)',
        etapes: [
          {
            titre: 'Pré-inscrire professeurs et coordinateurs',
            detail:
              'Renseignez nom, prénom, adresse e-mail, rôle (« Professeur » ou « Coordinateur ») et mode d’authentification. Cochez l’ouverture du lien d’invitation pour envoyer immédiatement l’e-mail de création de compte via Gmail (admin.suivi.stages@gmail.com) ou messagerie.',
          },
          {
            titre: 'Suivre les pré-inscriptions en attente et activer/désactiver des comptes',
            detail:
              'Consultez la liste des comptes en attente d’activation, renvoyez un lien de création si nécessaire, ou désactivez un compte utilisateur qui n’exerce plus dans l’établissement (sans accès aux comptes Administrateur).',
          },
        ],
      },
      {
        titre: '4. Contrôler les imports Pronote, archivages et journal d’audit',
        etapes: [
          {
            titre: 'Archiver ou restaurer un dossier élève',
            detail:
              'Depuis une fiche élève, archivez un élève ayant quitté l’établissement : son compte est désactivé et ses documents sont conservés en lecture pour l’équipe pédagogique. La restauration reste possible à tout moment.',
          },
          {
            titre: 'Consulter le Journal et annuler un import Pronote erroné',
            detail:
              'Dans « Administration » → « Journal », suivez la traçabilité des actions sensibles et utilisez si besoin la fonction d’annulation d’un lot d’import Pronote récent.',
          },
        ],
      },
    ],
    rappelsImportants: [
      'Un coordinateur ne peut pas créer, modifier ou désactiver un compte Administrateur ni effectuer de suppression physique définitive.',
      'Configurez en priorité les classes, dates de stage et référents par défaut avant d’importer les élèves depuis Pronote.',
    ],
  },

  admin: {
    role: 'admin',
    titre: 'Notice d’utilisation — Administrateur',
    sousTitre: 'Gouvernance complète, gestion des privilèges, sauvegardes et conformité sécurité',
    resume:
      'L’administrateur dispose de l’ensemble des droits pédagogiques et de coordination, augmentés des fonctions critiques de gouvernance : gestion des comptes administrateurs, sauvegardes/restaurations JSON, suppressions définitives, audit complet et dossier de sécurité.',
    prerequisConnexion:
      'Connectez-vous avec votre compte administrateur désigné ou préinscrit. Veillez à sécuriser l’accès à votre compte Google / mot de passe ainsi qu’à la boîte administrative admin.suivi.stages@gmail.com.',
    sections: [
      {
        titre: '1. Gestion complète des comptes et des rôles (« Administration »)',
        etapes: [
          {
            titre: 'Créer, modifier et révoquer tout type de compte',
            detail:
              'Dans « Utilisateurs et accès », pré-inscrivez élèves, professeurs, coordinateurs et autres administrateurs. Ajustez les rôles, activez les comptes créés de manière autonome en attente et désactivez immédiatement tout accès obsolète.',
          },
          {
            titre: 'Diffuser les invitations via la messagerie dédiée',
            detail:
              'Utilisez la fenêtre de lien de création de compte pour envoyer les accès par Gmail (admin.suivi.stages@gmail.com), messagerie locale ou lien Firebase, ou copier l’URL publique déployée.',
          },
        ],
      },
      {
        titre: '2. Sauvegardes, restaurations et maintenances (« Sauvegarde » & « Suppression »)',
        etapes: [
          {
            titre: 'Réaliser des exports complets JSON réguliers',
            detail:
              'Dans l’onglet « Sauvegarde », exportez l’intégralité de la base (classes, groupes, élèves, documents, fichiers joints, demandes, utilisateurs) afin de disposer d’une archive hors-ligne restaurable.',
          },
          {
            titre: 'Restaurer ou supprimer définitivement avec discernement',
            detail:
              'L’onglet « Suppression » (et le bouton Corbeille sur la liste des élèves) permet la suppression définitive de dossiers élèves, de classes vides ou de lots anciens après confirmation explicite.',
          },
        ],
      },
      {
        titre: '3. Audit, sécurité Front-end / Back-end et RGPD',
        etapes: [
          {
            titre: 'Superviser le Journal d’audit',
            detail:
              'Contrôlez l’historique complet des actions sensibles (connexions, créations, modifications de comptes, imports Pronote, envois de liens, archivages, restaurations et suppressions).',
          },
          {
            titre: 'Télécharger le dossier de sécurité Word (réservé Administrateur)',
            detail:
              'Dans l’onglet « Confidentialité », vous seul disposez du bouton « Télécharger le dossier de sécurité (Word .docx) » présentant l’architecture Front-end, Back-end, les règles Firestore et la conformité RGPD à destination de la direction ou du DPO.',
          },
          {
            titre: 'Vérifications périodiques dans la console Firebase',
            detail:
              'Maintenez à jour la liste des domaines autorisés (Authentication → Paramètres → Domaines autorisés), vérifiez les règles Firestore après toute évolution et configurez si souhaité admin.suivi.stages@gmail.com comme adresse de réponse des modèles d’e-mails Firebase.',
          },
        ],
      },
    ],
    rappelsImportants: [
      'Privilégiez l’archivage logique plutôt que la suppression définitive durant l’année scolaire afin de préserver la traçabilité.',
      'Effectuez une sauvegarde JSON avant toute opération de restauration ou de nettoyage massif de fin d’année.',
    ],
  },
};

export const ROLE_ORDER: RoleUtilisateur[] = ['eleve', 'professeur', 'coordinateur', 'admin'];
