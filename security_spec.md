# Spécification de Sécurité Firestore — LPO Jules Verne

## 1. Invariants de données et Relations (Master Source of Truth)
- **Identité & Rôles (`/utilisateurs/{uid}`)** : Un utilisateur authentifié (`email_verified == true`) ne peut créer son propre document `/utilisateurs/{uid}` qu'avec `role == 'eleve'` et `statut == 'inactif'` (sauf s'il s'agit de l'administrateur initial `vgratiot@gmail.com` ou s'il possède une préinscription vérifiée dans `/preinscriptions/{emailKey}` correspondant à son `request.auth.token.email`). Aucun utilisateur ne peut modifier son propre `role`, `statut`, ou `uid`.
- **Isolement Élève (`/eleves`, `/documents`, `/fichiers`, `/demandes`, `/historiqueClasses`)** : Un élève actif (`role == 'eleve'`, `statut == 'actif'`) ne peut lire ou lister que les documents où `resource.data.ownerUid == request.auth.uid` (ou `resource.data.ownerEmail == request.auth.token.email` lorsque non vide). Il ne peut jamais lire, lister, créer ou modifier le dossier d'un autre élève.
- **Intégrité Référentielle** :
  - Un `DocumentRecherche`, une `DemandeStage`, un `FichierJoint` et un `HistoriqueClasse` ne peuvent être créés que si le document parent `/eleves/$(incoming().eleveId)` existe (`exists(...)`).
  - Un `Groupe` ne peut être créé que si `/classes/$(incoming().classeId)` existe.
  - Une `Classe` ne peut être supprimée que par un coordinateur/admin (et l'application bloque déjà la suppression s'il reste des élèves).
- **Champs immuables et Horodatage serveur** :
  - `createdAt == request.time` à la création et `updatedAt == request.time && incoming().createdAt == existing().createdAt` à la mise à jour.
  - `id`, `eleveId`, `ownerUid` ne peuvent pas être usurpés par un élève lors des mises à jour.
- **Limites de taille et tableaux** :
  - Toute chaîne possède une borne `.size() <= MAX`.
  - Tout tableau possède une borne `.size() <= MAX` et une vérification de type du premier élément.

## 2. Les "Dirty Dozen" Payloads (Tentatives d'attaque à bloquer)
1. **Usurpation d'admin lors de l'inscription** : Un utilisateur non-admin envoie `{ role: "admin", statut: "actif" }` sur `/utilisateurs/{sonUid}` -> **PERMISSION_DENIED**.
2. **Élévation de privilège sur profil existant** : Un élève met à jour son propre `/utilisateurs/{sonUid}` en modifiant `role` vers `"professeur"` -> **PERMISSION_DENIED**.
3. **Lecture transversale PII** : Un élève tente `get` ou `list` sur `/utilisateurs` ou `/eleves` sans filtre `ownerUid == uid` -> **PERMISSION_DENIED**.
4. **Usurpation d'identité sur une demande de stage** : Un élève A crée une `DemandeStage` avec `eleveId: "eleve_B"` et `ownerUid: "uid_B"` -> **PERMISSION_DENIED**.
5. **Validation frauduleuse de son propre document** : Un élève met à jour `statut: "Validé"` ou `commentaire: "OK"` sur son propre document `/documents/{docId}` -> **PERMISSION_DENIED** (un élève ne peut déposer qu'au statut `'Déposé'`, seul un professeur/staff peut passer à `'Validé'` ou `'À corriger'`).
6. **Champ fantôme (Shadow Update)** : Un utilisateur ajoute `isVerified: true` ou `adminOverride: true` à une création ou mise à jour -> **PERMISSION_DENIED** via `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`.
7. **Empoisonnement d'ID (Resource Poisoning)** : Un utilisateur crée un document avec un ID de 500 caractères ou contenant des caractères spéciaux (`/`, `.`) -> **PERMISSION_DENIED** via `isValidId()`.
8. **Empoisonnement de valeur (Value Poisoning)** : Un élève envoie une chaîne de 50 Ko dans `entrepriseNom` ou un tableau de 100 éléments dans `historiqueEchanges` -> **PERMISSION_DENIED** via bornes `.size()`.
9. **Falsification d'horodatage** : Un client envoie `createdAt: new Date('2020-01-01')` au lieu de `serverTimestamp()` -> **PERMISSION_DENIED** via `incoming().createdAt == request.time`.
10. **Email non vérifié (Email Spoofing)** : Un jeton d'authentification avec `email: "vgratiot@gmail.com"` mais `email_verified: false` tente d'accéder aux données -> **PERMISSION_DENIED**.
11. **Écriture dans le journal d'audit par un élève non autorisé ou suppression du journal** : Un élève tente de supprimer ou modifier un enregistrement de `/journal/{id}` -> **PERMISSION_DENIED**.
12. **Création orpheline** : Création d'une `DemandeStage` pointant vers un `eleveId` inexistant -> **PERMISSION_DENIED** via `exists(/databases/$(database)/documents/eleves/$(incoming().eleveId))`.
