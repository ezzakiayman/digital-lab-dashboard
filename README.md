# Digital Lab • Tableau de bord public

La page de production consulte l’API publique du suivi. Les pages Vidéos et Cadence partagent cadence.json, publié par le poste Digital Lab après lecture de Sheets et de Drive. La date indique la dernière publication de données modifiées.

scopes recense les couples période et semaine du classeur, même sans validation. Chaque ligne de rows correspond à un fichier vidéo Drive distinct lié à une ligne terminée ou validée. Ordre des valeurs : jour de création Drive à Casablanca, responsable, niveau, format, période, semaine, diapositives, durée en millisecondes. Zéro pour une mesure indisponible. Le jour de création ne donne pas la date de validation.

Le producteur local conserve les identifiants Drive et les données privées hors de ce dépôt.
