# La voix

Exploration du 27 décembre 2026. **Rien n'est dans le jeu.** Deux sujets différents : faire parler le jeu, et faire parler les joueurs entre eux à distance.

## En bref

1. **La télé peut dire les phrases des réunions, bots compris.** C'est le plus simple et le plus utile dans un salon, surtout pour qui ne lit pas encore.
2. **La voix de proximité n'a d'intérêt qu'à distance.** Dans la même pièce, on s'entend déjà, et des téléphones qui captent et diffusent en même temps risquent l'écho.
3. **Son vrai obstacle est HTTPS, pas le code.** Aujourd'hui, aucun téléphone ne peut ouvrir son micro sur la page du jeu.
4. **Un bot peut parler tout de suite, mais pas écouter une vraie conversation.** La reconnaissance vocale essayée en local se trompe trop sur des phrases courtes.

## Les voix de synthèse

À écouter : [Les voix du frigo](https://claude.ai/artifact/LdHJwDYeFXab6j9FGUaVd2) (page privée).

**Une voix par aliment, pour les humains comme pour les bots.** Si seuls les bots avaient une voix de synthèse, elle les trahirait. La télé ne dirait que ce qu'elle affiche déjà : elle ne révèle rien de plus.

Essayé avec [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) de Kyutai, qui tourne sans carte graphique et sans Internet une fois le modèle téléchargé (219 Mo) :

- 56 phrases fabriquées en 8 s sur un MacBook. Pas essayé sur `sickbox`.
- Une phrase dure 1,7 s (médiane), 2,8 s au plus. Les bots laissent 2,5 s après chaque phrase (`READ_MS`) : il faudrait un peu plus, et une file d'attente quand deux joueurs parlent en même temps.
- **48 phrases sur 56 sont comprises par un logiciel de transcription.** Cinq des huit ratées sont « Je soupçonne… » : à écouter en premier. Et « aux œufs » a été compris « au zoo ».
- **L'accent est à juger à l'oreille.** Une seule voix du catalogue vient d'un enregistrement en français. Cinq autres ont été écartées parce qu'elles passaient mal : marius, azelma, george, peter_yearsley et mary.

| Aliment | Voix | Demi-tons | Vitesse | Licence de la voix |
|---|---|---|---|---|
| Carotte | lola | +2 | 1,05 | Common Voice, à vérifier |
| Œuf | fantine | +3 | 1 | CC BY 4.0 |
| Lait | estelle | 0 | 1 | CC0 |
| Tomate | eponine | +1 | 1 | CC BY 4.0 |
| Fromage | giovanni | −2 | 0,97 | Common Voice, à vérifier |
| Aubergine | caro_davy | −1 | 0,97 | CC0 |
| Brocoli | charles | +1 | 1 | CC BY 4.0 |
| Yaourt | jane | +3 | 1 | CC BY 4.0 |
| Maki | paul | 0 | 1,05 | CC BY 4.0 |
| Chocolat | stuart_bell | −2 | 0,97 | CC0 |

Le modèle est sous CC BY 4.0 : il faut citer Kyutai. Licences des voix : [catalogue](https://huggingface.co/kyutai/tts-voices).

### Des fichiers, ou une voix en direct

| | Fichiers préparés | Fabriqué pendant la partie |
|---|---|---|
| Dit les pseudos | Non : « la tomate », pas « Papa » | Oui |
| À installer sur l'ordinateur de la télé | Rien | Un programme de 8 Mo et son modèle |
| Poids dans le dépôt | 10 Mo environ | Rien |

**Proposition : des fichiers.** Dix voix et 91 morceaux chacune suffisent, si « J'ai vu la tomate » et « aux restes » sont mis bout à bout. Dire l'aliment plutôt que le pseudo aide aussi ceux qui ne lisent pas : ils voient la tomate, pas son nom. Il faudra écrire « au lait » et non « à le lait ».

La voix intégrée au navigateur a été écartée : elle dépend de l'ordinateur, et `sickbox` n'en aurait sans doute aucune : le programme dont Chromium se sert d'habitude sous Linux n'y est pas installé (`spd-say` est absent). Pas essayé dans son navigateur.

## La voix de proximité

### L'obstacle : HTTPS

Un navigateur ne donne le micro qu'à une page [sûre](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) : HTTPS, ou `localhost`. Vérifié dans Chrome le 27 décembre : à l'adresse `http://192.168…`, `navigator.mediaDevices` n'existe pas.

| Solution | Pour | Contre |
|---|---|---|
| Tunnel Cloudflare, sans compte | Une commande. Marche aussi pour ceux qui sont loin | L'adresse change à chaque fois, [aucune garantie de service](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/). Le jeu devient ouvert à qui connaît l'adresse |
| Un nom de domaine et son certificat | Adresse fixe | Un domaine à payer, un certificat à renouveler. Certaines box pourraient bloquer un nom qui mène au réseau local : à vérifier |
| Un certificat fait maison | Gratuit | Un avertissement ou une installation sur chaque téléphone |

**Proposition** : le tunnel pour essayer, un domaine si l'on garde la voix. Avec un tunnel, il faudra un code d'entrée. Pas encore essayé avec le jeu.

### Comment

- **Les téléphones se parlent directement** (WebRTC), et le serveur du jeu les met en relation. La voix ne passe pas par lui. Rien à installer : le navigateur s'occupe du son et du réseau.
- **Le serveur dit à chaque téléphone à qui envoyer sa voix**, d'après les positions. Celui qui n'est pas à portée ne reçoit rien : fouiller dans son navigateur ne lui apprend rien.
- **Certains réseaux empêchent la liaison directe.** Il faut alors un relais, par exemple [celui de Cloudflare](https://developers.cloudflare.com/realtime/turn/faq/), gratuit jusqu'à 1 000 Go.
- **La voix n'est jamais enregistrée**, ni par le tableau de bord ni dans les parties gardées.

### Règles proposées

| | Qui entend qui |
|---|---|
| Pendant la partie | Jusqu'à 6 cases et pas à travers les murs, de moins en moins fort avec la distance |
| Lumière coupée | Toujours 6 cases, alors qu'on ne voit plus qu'à 3 : on s'entend sans se voir |
| Le moisi | Comme les autres. Il voit à 8,5 cases mais n'entend pas plus loin |
| Réunion | Tous les vivants. Les phrases toutes prêtes restent, pour les bots et les enfants |
| Fantômes | Ils entendent les vivants, qui ne les entendent pas |
| Salon | Tout le monde |

### À quoi s'attendre

Part du temps où un humain a un autre humain vivant à portée, dans les 12 parties à trois humains et un bot :

| Portée | 4 cases | 6 cases | 8 cases | 10 cases | 12 cases |
|---|---|---|---|---|---|
| Quelqu'un à portée | 21 % | 28 % | 33 % | 38 % | 43 % |
| dont derrière un mur | 0 % | 1 % | 2 % | 4 % | 7 % |

- **À quatre, on serait seul presque trois quarts du temps.** À huit bots et un humain, quelqu'un est à portée 36 à 59 % du temps à 6 cases. Des joueurs qui peuvent se parler se rapprocheraient sans doute.
- **Les murs ne changent presque rien** jusqu'à 8 cases.

### Risques

- **iPhone** : sous iOS 27, plusieurs personnes signalent un son qui grésille quand le micro est ouvert, et souvent très bas si l'on coupe l'anti-écho ([bug WebKit](https://bugs.webkit.org/show_bug.cgi?id=326286), encore ouvert ; une seule personne le dit réglé dans iOS 27.2). À essayer en premier sur les téléphones de la famille.
- **Les bots se reconnaissent** : au milieu de vraies voix, ils se taisent ou parlent avec une voix de synthèse.
- **L'équilibre change** : crier « c'est lui ! » pendant une attaque n'a jamais été simulé.

## Des bots qui écoutent

Pour comprendre un joueur, un bot doit transcrire sa voix, puis en tirer une des phrases du jeu. Essai avec Whisper sur les 50 premières phrases de synthèse, en local :

| Modèle | Phrases exactes | Temps par phrase |
|---|---|---|
| small | 14 sur 50 | 1,2 s |
| large-v3-turbo | 26 sur 50 | 4,1 s |

C'est sévère : certaines de ces voix étaient mauvaises, « au reste » compte comme une faute, et les deux modèles tournaient en même temps. Mais une voix d'enfant, dans une pièce bruyante, ne sera sans doute pas plus facile. Passer par un service en ligne enverrait des voix d'enfants à un tiers : à éviter.

**Proposition** : les bots continuent d'écouter les phrases toutes prêtes, et rien d'autre.

## Étapes proposées

1. **Choisir les voix à l'oreille**, sur la page d'écoute.
2. **La télé dit les réunions**, avec un réglage pour la faire taire. À garder pour après les parties qui servent à juger le nouveau vote (voir [ameliorations.md](ameliorations.md)) : entendre les accusations fausserait la comparaison.
3. **Un essai de voix à distance**, jetable : deux téléphones, un tunnel, une soirée. Il dira si les iPhone suivent.
4. **La voix de proximité**, si l'essai est bon et si l'on joue vraiment à distance.
