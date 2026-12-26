# infra/ansible

Playbook de préparation d'un hôte Linux (Debian/Ubuntu) destiné à
exécuter les services applicatifs hors Kubernetes : installation de
Docker, outils CLI de base, pare-feu, utilisateur applicatif dédié
et répertoires de données.

## Contenu

| Chemin                      | Rôle                                                  |
| ---------------------------- | ------------------------------------------------------ |
| `site.yml`                   | Playbook principal, orchestre les rôles ci-dessous     |
| `inventories/example.ini`    | Exemple d'inventaire — à copier, jamais à committer avec de vraies valeurs |
| `group_vars/all.yml`         | Variables communes (utilisateur, répertoires, ports…) |
| `roles/cli_tools/`           | Outils CLI de base (curl, git, vim, htop…)             |
| `roles/app_user/`            | Utilisateur et groupe applicatifs dédiés               |
| `roles/data_dirs/`           | Répertoires de données persistantes                    |
| `roles/docker/`              | Installation et activation de Docker Engine            |
| `roles/firewall/`            | Pare-feu de base (`ufw`)                               |

## Utilisation

```bash
# Installer les collections nécessaires (community.general, ansible.posix)
ansible-galaxy collection install -r infra/ansible/requirements.yml

# Copier l'inventaire d'exemple et y renseigner les vrais hôtes
cp infra/ansible/inventories/example.ini infra/ansible/inventories/prod.ini
# éditer infra/ansible/inventories/prod.ini

# Prévisualiser les changements
ansible-playbook --check -i infra/ansible/inventories/prod.ini infra/ansible/site.yml

# Exécution réelle
ansible-playbook -i infra/ansible/inventories/prod.ini infra/ansible/site.yml
```

## Variables principales (`group_vars/all.yml`)

- `app_user` / `app_group` : utilisateur et groupe applicatifs dédiés
  (membre du groupe `docker` à l'issue du rôle `docker`).
- `app_data_root` / `app_data_dirs` : racine et sous-répertoires de
  données persistantes, créés avec `app_user` comme propriétaire.
- `cli_tools_packages` : paquets CLI installés.
- `firewall_allowed_tcp_ports` : ports TCP ouverts en plus de SSH
  (toujours autorisé pour ne pas couper l'accès à l'hôte).
- `firewall_enable_ipv6` : active le filtrage IPv6 d'ufw (`true` par
  défaut). À mettre à `false` uniquement sur un hôte dont la pile
  IPv6 ne supporte pas les cibles `ip6tables REJECT` (certains
  environnements de test conteneurisés).

## Validation réalisée

Testé sur un conteneur Ubuntu 22.04 privilégié avec `systemd`
(`geerlingguy/docker-ubuntu2204-ansible`), utilisé comme hôte de
test jetable à la place d'une VM complète, via le plugin de
connexion `community.docker.docker` :

- `ansible-playbook --check` : prévisualise correctement les tâches
  sur un hôte déjà provisionné (aucun changement signalé). Sur un
  hôte totalement vierge, `--check` s'arrête dès qu'un rôle ajoute
  un nouveau dépôt APT puis installe un paquet qui en dépend
  (`docker-ce`) : limitation connue du mode `--check` d'Ansible, qui
  ne peut pas interroger un dépôt qu'il n'a pas réellement déclaré
  au cours de la même exécution simulée. `--check` reste pleinement
  fiable pour détecter une dérive sur un hôte déjà provisionné.
- Exécution réelle sur un hôte vierge : `ok=21 changed=15 failed=0`.
- Deuxième exécution : `changed=0` (idempotence confirmée).
- Après exécution : `systemctl is-active docker` → `active`,
  `systemctl is-enabled docker` → `enabled`, `id job-tracker` montre
  l'utilisateur dédié membre du groupe `docker`, `/opt/job-tracker/`
  contient les répertoires attendus avec le bon propriétaire, et
  `ufw status verbose` montre le pare-feu actif avec les ports
  configurés.

Limite connue de ce conteneur de test (Docker-in-Docker) : le
`dockerd` installé démarre et répond normalement (`docker version`,
`docker info`), mais l'exécution d'un conteneur à l'intérieur
échoue sur une erreur de montage `overlay` imbriqué, propre à
l'empilement de deux pilotes de stockage `overlay2` sans
configuration `vfs` dédiée. Cette limitation est spécifique à
l'imbrication de conteneurs utilisée pour le test et ne concerne pas
une VM ou une machine réelle, cible normale de ce playbook.
