import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

const NAVY = '192F59';
const EMERALD = '27874B';
const LIGHT_NAVY = 'EEF3FA';
const LIGHT_EMERALD = 'EDF8F1';
const LIGHT_SLATE = 'F8FAFC';
const BORDER_COLOR = 'CBD5E1';
const TEXT_DARK = '0F172A';
const TEXT_MUTED = '475569';

function heading1(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 140 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 8, color: EMERALD, space: 4 },
    },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 30,
        color: NAVY,
        font: 'Calibri',
      }),
    ],
  });
}

function heading2(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 220, after: 90 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 24,
        color: EMERALD,
        font: 'Calibri',
      }),
    ],
  });
}

function bodyParagraph(text: string, options?: { boldPrefix?: string; spaceAfter?: number }): Paragraph {
  const runs: TextRun[] = [];
  if (options?.boldPrefix) {
    runs.push(
      new TextRun({
        text: options.boldPrefix,
        bold: true,
        size: 22,
        color: TEXT_DARK,
        font: 'Calibri',
      })
    );
  }
  runs.push(
    new TextRun({
      text,
      size: 22,
      color: TEXT_DARK,
      font: 'Calibri',
    })
  );
  return new Paragraph({
    spacing: { after: options?.spaceAfter ?? 120, line: 276 },
    children: runs,
  });
}

function bulletItem(title: string, description: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 90, line: 276 },
    children: [
      new TextRun({
        text: `${title} : `,
        bold: true,
        size: 21,
        color: NAVY,
        font: 'Calibri',
      }),
      new TextRun({
        text: description,
        size: 21,
        color: TEXT_DARK,
        font: 'Calibri',
      }),
    ],
  });
}

function calloutBox(title: string, text: string, bgHex = LIGHT_NAVY, accentHex = NAVY): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      left: { style: BorderStyle.SINGLE, size: 24, color: accentHex },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: bgHex },
            margins: { top: 140, bottom: 140, left: 200, right: 200 },
            children: [
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    size: 22,
                    color: accentHex,
                    font: 'Calibri',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 0, line: 264 },
                children: [
                  new TextRun({
                    text,
                    size: 20,
                    color: TEXT_DARK,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function styledTable(headers: string[], rows: string[][], colWidthsPct?: number[]): Table {
  const tableBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    insideVertical: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  };

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h, idx) =>
      new TableCell({
        width: colWidthsPct ? { size: colWidthsPct[idx], type: WidthType.PERCENTAGE } : undefined,
        shading: { type: ShadingType.CLEAR, fill: NAVY },
        margins: { top: 110, bottom: 110, left: 130, right: 130 },
        children: [
          new Paragraph({
            spacing: { after: 0 },
            children: [
              new TextRun({
                text: h,
                bold: true,
                size: 19,
                color: 'FFFFFF',
                font: 'Calibri',
              }),
            ],
          }),
        ],
      })
    ),
  });

  const dataRows = rows.map(
    (row, rowIdx) =>
      new TableRow({
        children: row.map((cell, idx) =>
          new TableCell({
            width: colWidthsPct ? { size: colWidthsPct[idx], type: WidthType.PERCENTAGE } : undefined,
            shading: {
              type: ShadingType.CLEAR,
              fill: rowIdx % 2 === 1 ? LIGHT_SLATE : 'FFFFFF',
            },
            margins: { top: 90, bottom: 90, left: 130, right: 130 },
            children: [
              new Paragraph({
                spacing: { after: 0, line: 240 },
                children: [
                  new TextRun({
                    text: cell,
                    bold: idx === 0,
                    size: 19,
                    color: idx === 0 ? NAVY : TEXT_DARK,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [headerRow, ...dataRows],
  });
}

export function buildSecurityDocument(): Document {
  const dateGeneration = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return new Document({
    title: 'Dossier de Sécurité – Suivi des Stages LPO Jules Verne',
    subject: 'Présentation de la sécurité Front-end et Back-end',
    creator: 'LPO Jules Verne – Château-Thierry',
    description:
      'Document de présentation technique et fonctionnelle de la sécurité Front-end et Back-end de l’application Suivi des Stages.',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'LPO Jules Verne (Château-Thierry) · Dossier de Sécurité – Suivi des Stages',
                    size: 18,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `Document de sécurité Front-end & Back-end · Édité le ${dateGeneration} · Page `,
                    size: 18,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 18,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    text: ' / ',
                    size: 18,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 18,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          // =========================================================
          // PAGE DE GARDE
          // =========================================================
          new Paragraph({
            spacing: { before: 700, after: 120 },
            children: [
              new TextRun({
                text: 'LYCÉE POLYVALENT JULES VERNE · CHÂTEAU-THIERRY',
                bold: true,
                size: 22,
                color: EMERALD,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: 'Dossier d’Architecture et de Sécurité',
                bold: true,
                size: 48,
                color: NAVY,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 400 },
            children: [
              new TextRun({
                text: 'Application « Suivi des recherches de stage » (CAP & Bac Pro)\nPrésentation détaillée des mesures de sécurité Front-end, Back-end et RGPD',
                size: 26,
                color: TEXT_MUTED,
                font: 'Calibri',
              }),
            ],
          }),

          styledTable(
            ['Élément', 'Détail de référence'],
            [
              ['Application', 'Suivi des Stages – LPO Jules Verne'],
              ['Public cible', 'Élèves (CAP / Bac Pro), Professeurs référents, Coordinateurs, Administrateurs'],
              ['Architecture Front-end', 'Application Web SPA React 19, TypeScript strict, Vite, Tailwind CSS'],
              ['Architecture Back-end', 'Google Cloud / Firebase Authentication & Cloud Firestore (règles serveur)'],
              ['Localisation des données', 'Région européenne europe-west2 (chiffrement en transit TLS & au repos)'],
              ['Messagerie administrative', 'admin.suivi.stages@gmail.com'],
              ['Date d’édition', dateGeneration],
            ],
            [32, 68]
          ),

          new Paragraph({ spacing: { before: 320, after: 120 }, children: [] }),

          calloutBox(
            'Principe fondamental de sécurité : Défense en profondeur',
            'Aucune confiance n’est accordée au poste client : l’interface Front-end assure le confort d’usage, le filtrage visuel par rôle et la validation préventive des saisies, mais l’intégralité des contrôles d’accès, de l’isolation des dossiers élèves et de la validation des données est appliquée côté serveur par Firebase Authentication et les règles de sécurité Firestore (firestore.rules).',
            LIGHT_EMERALD,
            EMERALD
          ),

          new Paragraph({ children: [new PageBreak()] }),

          // =========================================================
          // 1. SYNTHESE EXECUTIVE & ARCHITECTURE
          // =========================================================
          heading1('1. Architecture générale et périmètre des données'),
          bodyParagraph(
            'L’application centralise le suivi des documents préparatoires (CV, lettre de motivation, document réponse) et des démarches de recherche de stage des élèves de CAP et Bac Pro du LPO Jules Verne. Son architecture repose sur deux couches complémentaires strictement découplées :'
          ),
          bulletItem(
            'Couche Front-end (Navigateur)',
            'Interface Web responsive développée en React 19 et TypeScript. Elle interagit directement avec les services Firebase via HTTPS/TLS à l’aide de jetons d’identité signés (JWT Firebase Auth).'
          ),
          bulletItem(
            'Couche Back-end (Firebase / Google Cloud europe-west2)',
            'Authentification gérée par Firebase Authentication, base documentaire Cloud Firestore dédiée et politique de sécurité déclarative exécutée côté serveur avant toute lecture ou écriture.'
          ),
          bulletItem(
            'Absence de traitement tiers non maîtrisé',
            'Aucune donnée personnelle d’élève n’est transmise à des services publicitaires, d’analyse comportementale ou d’intelligence artificielle externe.'
          ),

          new Paragraph({ spacing: { before: 120, after: 80 }, children: [] }),

          // =========================================================
          // 2. SECURITE COTE FRONT-END
          // =========================================================
          heading1('2. Sécurité côté Front-end (Client SPA React / TypeScript)'),

          heading2('2.1. Authentification, vérification d’identité et gestion des sessions'),
          bulletItem(
            'Modes de connexion sécurisés',
            'Connexion par compte Google (OAuth 2.0 via fenêtre dédiée) ou par couple adresse e-mail / mot de passe géré par Firebase Authentication (mots de passe hachés et jamais stockés ni visibles dans l’application).'
          ),
          bulletItem(
            'Vérification obligatoire de l’adresse e-mail',
            'Toute création de compte autonome par e-mail/mot de passe impose la validation du lien de confirmation envoyé par e-mail avant d’accéder aux données. Lors de la validation, le jeton JWT est immédiatement rafraîchi (getIdToken(true)) afin de propager l’état email_verified au serveur.'
          ),
          bulletItem(
            'Invitation à jeton unique',
            'Les liens de création de compte générés par l’équipe pédagogique reposent sur un jeton UUID à usage unique rattaché à l’adresse e-mail exacte du destinataire et détruit après activation.'
          ),
          bulletItem(
            'Blocage des comptes non rattachés',
            'Tout nouvel utilisateur sans pré-inscription préalable est créé avec le statut « inactif » et orienté vers un écran d’attente bloquant l’accès à toute donnée applicative.'
          ),

          heading2('2.2. Cloisonnement de l’interface par rôle (RBAC Front-end)'),
          bodyParagraph(
            'Dès l’ouverture de session, le routeur applicatif et la barre de navigation filtrent les écrans et actions selon le rôle du compte connecté :'
          ),
          styledTable(
            ['Rôle', 'Écrans accessibles', 'Restrictions Front-end'],
            [
              [
                'Élève (eleve)',
                'Ma fiche élève, Documents, Demandes de stage, Ressources, Confidentialité',
                'Accès strictement verrouillé sur sa propre fiche (currentEleve) ; aucun accès au tableau de bord, à la liste des élèves, à l’import Pronote, aux statistiques ni à l’administration.',
              ],
              [
                'Professeur (professeur)',
                'Tableau de bord, Liste des élèves, Fiches élèves, Documents, Demandes, Import Pronote, Ressources, Statistiques, Confidentialité',
                'Ouverture par défaut sur le tableau de bord ; pas d’accès à l’onglet Administration (gestion des rôles, journal complet, suppression définitive).',
              ],
              [
                'Coordinateur (coordinateur)',
                'Tous les écrans pédagogiques + Administration (classes, groupes, comptes encadrants, journal)',
                'Ne peut pas créer, modifier ou supprimer un compte administrateur ni supprimer définitivement des dossiers élèves.',
              ],
              [
                'Administrateur (admin)',
                'Accès complet, y compris sauvegarde/restauration JSON et suppression définitive',
                'Auto-suppression du compte administrateur bloquée ; confirmations explicites requises pour toute suppression irréversible.',
              ],
            ],
            [20, 38, 42]
          ),

          heading2('2.3. Protection contre les failles Web (XSS, injections et validation)'),
          bulletItem(
            'Protection XSS native React & TypeScript',
            'L’ensemble du rendu repose sur JSX avec échappement automatique des chaînes. Aucune injection HTML brute (dangerouslySetInnerHTML) ni évaluation dynamique (eval) n’est utilisée dans le code source.'
          ),
          bulletItem(
            'Validation et bornage défensif des saisies',
            'Avant chaque requête Firestore, les champs textuels sont nettoyés et bornés (longueurs maximales synchronisées avec les règles serveur), les adresses e-mail sont normalisées en minuscules et les champs non définis sont purgés.'
          ),
          bulletItem(
            'Contrôle des fichiers déposés',
            'Les pièces jointes (CV, lettres de motivation, documents réponse) sont contrôlées côté client avant encodage : formats autorisés (PDF, DOCX, images) et taille maximale plafonnée à 700 Ko par fichier.'
          ),
          bulletItem(
            'Zéro secret ni PII en stockage local navigateur',
            'Aucun mot de passe, clé privée ou base élève n’est stocké dans localStorage ou sessionStorage (seules des préférences techniques non sensibles y figurent, comme l’URL publique de lien d’invitation).'
          ),
          bulletItem(
            'Capture maîtrisée des erreurs',
            'Un composant ErrorBoundary et une fonction structurée de remontée d’erreur interceptent les anomalies d’accès sans exposer de pile technique brute ni d’informations sensibles à l’utilisateur final.'
          ),

          new Paragraph({ children: [new PageBreak()] }),

          // =========================================================
          // 3. SECURITE COTE BACK-END
          // =========================================================
          heading1('3. Sécurité côté Back-end (Firebase Authentication & Cloud Firestore)'),

          heading2('3.1. Infrastructure, hébergement et chiffrement'),
          bulletItem(
            'Hébergement européen',
            'La base de données Firestore est provisionnée en région europe-west2 (Europe), garantissant la résidence des données scolaires sur le territoire européen.'
          ),
          bulletItem(
            'Chiffrement natif',
            'Tous les échanges entre le navigateur et les serveurs Google Cloud / Firebase transitent via HTTPS (TLS), et les documents stockés dans Firestore sont chiffrés au repos.'
          ),

          heading2('3.2. Modèle de règles Firestore : Refus par défaut & Identité vérifiée'),
          bodyParagraph(
            'La sécurité des données repose sur le fichier firestore.rules déployé sur l’instance Firestore. Le fichier débute par une règle globale de refus absolu (match /{document=**} { allow read, write: if false; }), puis n’ouvre explicitement que les opérations validées par des prédicats stricts :'
          ),
          bulletItem(
            'Vérification de session et d’e-mail',
            'La fonction isVerifiedUser() exige une authentification valide (request.auth != null) accompagnée d’une adresse e-mail vérifiée (request.auth.token.email_verified == true).'
          ),
          bulletItem(
            'Vérification du statut actif en base',
            'La fonction isActiveUser() vérifie l’existence du profil /utilisateurs/{uid} et impose statut == "actif". Un élève archivé ou un utilisateur désactivé perd immédiatement tout droit d’accès côté serveur.'
          ),
          bulletItem(
            'Cloisonnement strict du dossier élève',
            'Les fonctions isEleveRecordOwner() et isEleveChildOwner() n’autorisent un élève à lire ou modifier un document que si son UID (ownerUid), son identifiant élève rattaché (myUserData().eleveId) ou son e-mail vérifié (ownerEmail) correspond exactement à la ressource ciblée.'
          ),

          heading2('3.3. Matrice des droits serveur par collection Firestore'),
          styledTable(
            ['Collection', 'Accès Élève (actif)', 'Accès Professeur', 'Accès Coordinateur / Admin'],
            [
              ['utilisateurs', 'Lecture de son profil et des coordonnées des encadrants ; édition limitée à nom/prénom uniquement', 'Lecture ; création/édition limitée aux comptes élèves (sans changement de rôle)', 'Coordinateur : gestion hors admin · Admin : gestion complète (hors auto-suppression)'],
              ['preinscriptions', 'Lecture/suppression uniquement de sa propre pré-inscription (e-mail vérifié)', 'Lecture et création/édition/suppression pour le rôle élève', 'Gestion complète (Admin requis pour pré-inscrire un administrateur)'],
              ['invitations', 'Lecture/suppression de son invitation associée à son e-mail', 'Lecture et création/édition/suppression pour le rôle élève', 'Gestion complète selon hiérarchie de rôle'],
              ['classes & groupes', 'Lecture seule (référentiel des classes et groupes)', 'Lecture, création et édition limitée aux dates de stage et professeur référent', 'Création, édition complète et suppression'],
              ['eleves', 'Lecture de son propre dossier uniquement ; édition limitée à projetProfessionnel et rattachement UID', 'Lecture, création et mise à jour des dossiers élèves', 'Gestion complète ; suppression physique réservée à l’Admin'],
              ['documents', 'Lecture/création de ses propres documents ; dépôt limité au statut « Déposé » (jamais « Validé »)', 'Lecture, création et validation pédagogique (« Validé » / « À corriger »)', 'Gestion complète ; suppression réservée à l’Admin'],
              ['fichiers', 'Lecture/dépôt de ses propres pièces jointes (<= 750 Ko)', 'Lecture et dépôt pour les élèves', 'Lecture/dépôt ; mise à jour/suppression réservée à l’Admin'],
              ['demandes', 'Lecture, création, modification et suppression de ses propres demandes (sauf si « Stage confirmé »)', 'Lecture, création, modification et suppression', 'Gestion complète'],
              ['historiqueClasses', 'Lecture de son propre historique de classe uniquement', 'Lecture et création lors d’un changement de classe', 'Lecture, création ; suppression réservée à l’Admin'],
              ['journal', 'Aucun accès en lecture ; création limitée à ses propres traces d’action', 'Lecture et écriture de nouvelles entrées (aucune modification/suppression)', 'Coordinateur : peut marquer « annule » sur un lot · Suppression réservée à l’Admin'],
              ['parametres', 'Aucun accès (refus total)', 'Lecture et écriture de la configuration d’import Pronote', 'Lecture, écriture ; suppression réservée à l’Admin'],
            ],
            [18, 28, 26, 28]
          ),

          heading2('3.4. Contrôles d’intégrité et blocage des attaques côté serveur'),
          bodyParagraph(
            'Même si un attaquant contournait l’interface Front-end et envoyait des requêtes forgées directement vers l’API Firestore, les règles serveur bloquent systématiquement les scénarios suivants :'
          ),
          bulletItem(
            'Anti-élévation de privilège',
            'Un utilisateur ne peut jamais s’auto-attribuer le rôle professeur, coordinateur ou admin à l’inscription ni modifier son propre role, statut ou uid après création.'
          ),
          bulletItem(
            'Anti-champs fantômes (Liste blanche stricte)',
            'Chaque entité valide la liste exacte des clés autorisées via keys().hasAll(...) et keys().hasOnly(...) (et affectedKeys().hasOnly(...) en mise à jour). Tout champ supplémentaire est rejeté.'
          ),
          bulletItem(
            'Anti-falsification de validation pédagogique',
            'Un élève ne peut jamais passer son propre CV ou document au statut « Validé » ni modifier le commentaire du professeur ; ces opérations sont réservées aux comptes enseignants.'
          ),
          bulletItem(
            'Horodatage et intégrité référentielle',
            'Les dates createdAt et updatedAt doivent correspondre exactement à l’horloge serveur (request.time). Aucun document enfant (document, demande, fichier, historique) ne peut être créé pour un élève inexistant.'
          ),
          bulletItem(
            'Protection contre les payloads abusifs',
            'Les identifiants sont contraints par expression régulière (isValidId), les chaînes et tableaux possèdent des bornes de longueur maximales strictes et les fichiers joints sont plafonnés en taille.'
          ),

          new Paragraph({ children: [new PageBreak()] }),

          // =========================================================
          // 4. RGPD, CYCLE DE VIE & GOUVERNANCE
          // =========================================================
          heading1('4. Conformité RGPD, cycle de vie des données et recommandations'),

          heading2('4.1. Minimisation et périmètre strict des données'),
          bulletItem(
            'Données strictement nécessaires',
            'Identité scolaire, e-mail de connexion, classe/groupe, projet professionnel, documents préparatoires de recherche de stage et suivi des candidatures en entreprise.'
          ),
          bulletItem(
            'Données explicitement exclues',
            'Aucune note scolaire, aucune absence, aucune donnée médicale ou sociale, ni aucune convention de stage ou signature électronique.'
          ),

          heading2('4.2. Archivage, traçabilité et portabilité'),
          bulletItem(
            'Journal d’audit infalsifiable pour les utilisateurs',
            'Les actions critiques (création/modification de comptes, imports CSV Pronote avec possibilité d’annulation par lot, envois de liens de connexion, archivages, restaurations et suppressions) sont enregistrées dans la collection /journal.'
          ),
          bulletItem(
            'Archivage logique et droit à l’oubli',
            'Les élèves sortants sont archivés logiquement (statut « archive ») avec désactivation automatique du compte associé. La suppression physique complète est réservée à l’administrateur.'
          ),
          bulletItem(
            'Portabilité et sauvegarde',
            'Tout utilisateur peut exporter ses données accessibles au format JSON depuis l’onglet Confidentialité ; l’administrateur dispose d’un export/restauration complet depuis l’onglet Administration.'
          ),

          heading2('4.3. Points de vigilance et recommandations d’exploitation'),
          bulletItem(
            'Domaines autorisés Firebase Authentication',
            'Vérifier dans la console Firebase (Authentication → Paramètres → Domaines autorisés) que seule l’URL de production déployée (et les domaines de test nécessaires) y figurent.'
          ),
          bulletItem(
            'Revue périodique des accès et règles',
            'Revoir chaque trimestre la liste des comptes coordinateurs/professeurs actifs, désactiver les personnels sortants et conserver la validation ESLint des règles Firestore lors de toute évolution.'
          ),
          bulletItem(
            'Configuration de la messagerie d’envoi',
            'L’adresse admin.suivi.stages@gmail.com est configurée dans l’application comme adresse d’envoi et de réponse pour les invitations via Gmail/messagerie ; pour les e-mails automatiques système Firebase (réinitialisation ou vérification), paramétrer si souhaité l’adresse de réponse dans la console Firebase Authentication.'
          ),
        ],
      },
    ],
  });
}

export async function downloadSecurityDocx(): Promise<void> {
  const doc = buildSecurityDocument();
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const dateSuffix = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `Dossier_Securite_Suivi_Stages_LPO_Jules_Verne_${dateSuffix}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
