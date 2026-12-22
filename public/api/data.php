<?php
/**
 * Gestion Asso — stockage des données sur le serveur.
 *
 * Les données sont enregistrées dans un dossier PRIVÉ de l'hébergement, hors du site et hors
 * du dépôt Git : un « git pull » ou une mise à jour ne peut pas les effacer.
 *
 * Ordre de recherche du dossier :
 *   1. variable d'environnement GESTION_ASSO_DATA (chemin complet) ;
 *   2. dossier « private » de l'abonnement Plesk (…\vhosts\<domaine>\private\gestion-asso) ;
 *   3. dossier « donnees » à la racine du dépôt (ignoré par Git, jamais servi par le site).
 *
 * Compatible PHP 7.4 et plus. Toutes les requêtes sont en JSON :
 *   GET  ?action=status            état (configuré, connecté)
 *   POST ?action=setup             création du premier compte (seulement s'il n'en existe aucun)
 *   POST ?action=login / logout
 *   GET  ?action=load              données + version
 *   POST ?action=save              { baseVersion, data } → nouvelle version (409 si modifié ailleurs)
 *   GET  ?action=users / POST ?action=addUser, removeUser, password
 *   GET  ?action=backups / POST ?action=restore { file }
 */

declare(strict_types=1);

const MAX_BODY = 20 * 1024 * 1024; // 20 Mo
const SESSION_DAYS = 14;
const BACKUP_EVERY = 3600; // une copie de sauvegarde au plus par heure…
const BACKUP_KEEP = 200; // …et les 200 dernières conservées
const LOGIN_MAX_FAILS = 5; // tentatives avant blocage
const LOGIN_BLOCK = 900; // blocage de 15 minutes

date_default_timezone_set('Europe/Paris');

// l'extension mbstring n'est pas toujours activée : repli sur les fonctions simples
function lower(string $s): string { return function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s); }
function len(string $s): int { return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen(utf8_decode_safe($s)); }
function utf8_decode_safe(string $s): string { return (string)preg_replace('/[\x80-\xBF]/', '', $s); }

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Gestion-Asso: 1');

function reply(int $code, array $payload): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(int $code, string $message, array $extra = []): void
{
    reply($code, array_merge(['ok' => false, 'error' => $message], $extra));
}

// ---------------------------------------------------------------------------
// Dossier des données
// ---------------------------------------------------------------------------
function ensureDir(string $dir): bool
{
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) return false;
    $probe = $dir . DIRECTORY_SEPARATOR . '.ecriture-test';
    if (@file_put_contents($probe, 'ok') === false) return false;
    @unlink($probe);
    return true;
}

function protectDir(string $dir): void
{
    // au cas où le dossier serait un jour placé dans la partie publique du site
    $webConfig = $dir . DIRECTORY_SEPARATOR . 'web.config';
    if (!file_exists($webConfig)) {
        @file_put_contents($webConfig, "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<configuration><system.webServer><security><authorization><remove users=\"*\" roles=\"\" verbs=\"\" /><add accessType=\"Deny\" users=\"*\" /></authorization></security></system.webServer></configuration>\n");
    }
    $htaccess = $dir . DIRECTORY_SEPARATOR . '.htaccess';
    if (!file_exists($htaccess)) @file_put_contents($htaccess, "Require all denied\nDeny from all\n");
}

function dataDir(): string
{
    static $found = null;
    if ($found !== null) return $found;

    $candidates = [];
    $env = getenv('GESTION_ASSO_DATA');
    if ($env) $candidates[] = rtrim($env, '/\\');

    // dossier « private » de Plesk : frère d'un dossier parent du site
    $dir = __DIR__;
    for ($i = 0; $i < 6; $i++) {
        $parent = dirname($dir);
        if ($parent === $dir) break;
        if (is_dir($parent . DIRECTORY_SEPARATOR . 'private')) {
            $candidates[] = $parent . DIRECTORY_SEPARATOR . 'private' . DIRECTORY_SEPARATOR . 'gestion-asso';
            break;
        }
        $dir = $parent;
    }

    // racine du dépôt (dossier contenant .git ou package.json), dossier « donnees » ignoré par Git
    $dir = __DIR__;
    for ($i = 0; $i < 4; $i++) {
        $dir = dirname($dir);
        if (is_dir($dir . DIRECTORY_SEPARATOR . '.git') || is_file($dir . DIRECTORY_SEPARATOR . 'package.json')) {
            $candidates[] = $dir . DIRECTORY_SEPARATOR . 'donnees';
            break;
        }
    }

    foreach ($candidates as $c) {
        if (ensureDir($c)) {
            protectDir($c);
            foreach (['sauvegardes', 'sessions'] as $sub) ensureDir($c . DIRECTORY_SEPARATOR . $sub);
            return $found = $c;
        }
    }
    fail(500, "Aucun dossier où enregistrer les données n'est accessible en écriture sur le serveur.", ['code' => 'no_storage']);
    return '';
}

function path(string $name): string
{
    return dataDir() . DIRECTORY_SEPARATOR . $name;
}

function readJson(string $file, $default)
{
    if (!is_file($file)) return $default;
    $raw = @file_get_contents($file);
    if ($raw === false) return $default;
    $v = json_decode($raw, true);
    return $v === null ? $default : $v;
}

/** Écriture atomique : fichier temporaire puis renommage, pour ne jamais laisser un fichier à moitié écrit. */
function writeJson(string $file, $value): void
{
    $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($json === false) fail(500, 'Données impossibles à enregistrer (encodage).');
    $tmp = $file . '.tmp-' . bin2hex(random_bytes(4));
    if (@file_put_contents($tmp, $json, LOCK_EX) === false) fail(500, "Écriture impossible sur le serveur (disque plein ou droits insuffisants).");
    if (!@rename($tmp, $file)) {
        // Windows : rename échoue si la cible existe sur certaines versions
        @unlink($file);
        if (!@rename($tmp, $file)) {
            @unlink($tmp);
            fail(500, "Écriture impossible sur le serveur.");
        }
    }
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------
function startSession(): void
{
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', (string)(SESSION_DAYS * 86400));
    session_save_path(path('sessions'));
    session_name('GESTIONASSO');
    session_set_cookie_params([
        'lifetime' => SESSION_DAYS * 86400,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

function currentUser(): ?string
{
    $u = $_SESSION['user'] ?? null;
    if (!is_string($u)) return null;
    // un compte supprimé n'a plus accès, même avec une session ouverte
    foreach (users() as $x) if ($x['name'] === $u) return $u;
    return null;
}

function requireUser(): string
{
    $u = currentUser();
    if ($u === null) fail(401, 'Connexion nécessaire.', ['code' => 'auth']);
    return $u;
}

// ---------------------------------------------------------------------------
// Comptes
// ---------------------------------------------------------------------------
function users(): array
{
    $u = readJson(path('comptes.json'), ['users' => []]);
    return is_array($u['users'] ?? null) ? $u['users'] : [];
}

function saveUsers(array $users): void
{
    writeJson(path('comptes.json'), ['users' => array_values($users)]);
}

function validName(string $n): bool
{
    return (bool)preg_match('/^[\p{L}\p{N}._@ -]{2,60}$/u', $n);
}

function validPassword(string $p): ?string
{
    if (len($p) < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
    return null;
}

function clientIp(): string
{
    return substr(preg_replace('/[^0-9a-fA-F:.]/', '', $_SERVER['REMOTE_ADDR'] ?? 'inconnue'), 0, 64);
}

function loginBlocked(): int
{
    $attempts = readJson(path('tentatives.json'), []);
    $a = $attempts[clientIp()] ?? null;
    if (!$a) return 0;
    if (($a['fails'] ?? 0) >= LOGIN_MAX_FAILS && time() - ($a['last'] ?? 0) < LOGIN_BLOCK) {
        return LOGIN_BLOCK - (time() - $a['last']);
    }
    return 0;
}

function recordLogin(bool $success): void
{
    $attempts = readJson(path('tentatives.json'), []);
    $now = time();
    foreach ($attempts as $ip => $a) if ($now - ($a['last'] ?? 0) > LOGIN_BLOCK) unset($attempts[$ip]);
    $ip = clientIp();
    if ($success) unset($attempts[$ip]);
    else {
        $prev = $attempts[$ip] ?? ['fails' => 0];
        $attempts[$ip] = ['fails' => ($prev['fails'] ?? 0) + 1, 'last' => $now];
    }
    writeJson(path('tentatives.json'), $attempts);
}

// ---------------------------------------------------------------------------
// Données
// ---------------------------------------------------------------------------
function loadStore(): array
{
    return readJson(path('donnees.json'), ['version' => 0, 'updatedAt' => null, 'updatedBy' => null, 'data' => null]);
}

function backupIfDue(bool $force = false): void
{
    $file = path('donnees.json');
    if (!is_file($file)) return;
    $dir = path('sauvegardes');
    $list = glob($dir . DIRECTORY_SEPARATOR . 'donnees-*.json') ?: [];
    sort($list);
    $last = end($list);
    if (!$force && $last && time() - filemtime($last) < BACKUP_EVERY) return;
    @copy($file, $dir . DIRECTORY_SEPARATOR . 'donnees-' . date('Ymd-His') . '.json');
    $list = glob($dir . DIRECTORY_SEPARATOR . 'donnees-*.json') ?: [];
    sort($list);
    while (count($list) > BACKUP_KEEP) @unlink(array_shift($list));
}

function body(): array
{
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
    if ($raw === false) $raw = '';
    if (strlen($raw) > MAX_BODY) fail(413, 'Données trop volumineuses.');
    if ($raw === '') return [];
    $v = json_decode($raw, true);
    if (!is_array($v)) fail(400, 'Requête illisible.');
    return $v;
}

/** Contrôle minimal de la forme des données envoyées. */
function looksLikeAppData($d): bool
{
    if (!is_array($d)) return false;
    foreach (['members', 'subscriptions', 'events', 'transactions'] as $k) {
        if (!isset($d[$k]) || !is_array($d[$k])) return false;
    }
    return isset($d['settings']) && is_array($d['settings']);
}

// ---------------------------------------------------------------------------
// Routage
// ---------------------------------------------------------------------------
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = (string)($_GET['action'] ?? 'status');

// protection CSRF : les écritures doivent venir de l'application (en-tête personnalisé + JSON)
if ($method === 'POST') {
    if (($_SERVER['HTTP_X_GESTION_ASSO'] ?? '') !== '1') fail(403, 'Requête refusée.');
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) fail(415, 'Format refusé.');
} elseif ($method !== 'GET') {
    fail(405, 'Méthode non autorisée.');
}

dataDir();
startSession();

switch ($action) {
    case 'status':
        $u = currentUser();
        $store = $u ? loadStore() : null;
        reply(200, [
            'ok' => true,
            'app' => 'gestion-asso',
            'configured' => count(users()) > 0,
            'user' => $u,
            'version' => $store['version'] ?? null,
            'php' => PHP_VERSION,
        ]);

    case 'setup':
        if ($method !== 'POST') fail(405, 'Méthode non autorisée.');
        if (count(users()) > 0) fail(409, 'Un compte existe déjà : connectez-vous.', ['code' => 'configured']);
        $b = body();
        $name = trim((string)($b['user'] ?? ''));
        $pass = (string)($b['password'] ?? '');
        if (!validName($name)) fail(400, "Nom d'utilisateur invalide (2 à 60 lettres, chiffres, espaces, . _ - @).");
        if ($err = validPassword($pass)) fail(400, $err);
        saveUsers([['name' => $name, 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'createdAt' => date('c')]]);
        if (isset($b['data']) && looksLikeAppData($b['data'])) {
            writeJson(path('donnees.json'), ['version' => 1, 'updatedAt' => date('c'), 'updatedBy' => $name, 'data' => $b['data']]);
        }
        session_regenerate_id(true);
        $_SESSION['user'] = $name;
        reply(200, ['ok' => true, 'user' => $name]);

    case 'login':
        if ($method !== 'POST') fail(405, 'Méthode non autorisée.');
        if ($wait = loginBlocked()) fail(429, 'Trop de tentatives. Réessayez dans ' . (int)ceil($wait / 60) . ' minute(s).');
        $b = body();
        $name = trim((string)($b['user'] ?? ''));
        $pass = (string)($b['password'] ?? '');
        foreach (users() as $i => $u) {
            if (lower($u['name']) === lower($name) && password_verify($pass, $u['hash'])) {
                recordLogin(true);
                if (password_needs_rehash($u['hash'], PASSWORD_DEFAULT)) {
                    $all = users();
                    $all[$i]['hash'] = password_hash($pass, PASSWORD_DEFAULT);
                    saveUsers($all);
                }
                session_regenerate_id(true);
                $_SESSION['user'] = $u['name'];
                reply(200, ['ok' => true, 'user' => $u['name']]);
            }
        }
        recordLogin(false);
        usleep(800000); // ralentit les essais en série
        fail(401, 'Identifiant ou mot de passe incorrect.', ['code' => 'bad_login']);

    case 'logout':
        $_SESSION = [];
        session_destroy();
        reply(200, ['ok' => true]);

    case 'load':
        requireUser();
        reply(200, ['ok' => true] + loadStore());

    case 'save':
        if ($method !== 'POST') fail(405, 'Méthode non autorisée.');
        $user = requireUser();
        $b = body();
        if (!looksLikeAppData($b['data'] ?? null)) fail(400, 'Données incomplètes : enregistrement refusé.');
        $lock = fopen(path('verrou'), 'c');
        if (!$lock || !flock($lock, LOCK_EX)) fail(503, 'Serveur occupé, nouvel essai…');
        $store = loadStore();
        $base = (int)($b['baseVersion'] ?? -1);
        if ($base !== (int)$store['version']) {
            flock($lock, LOCK_UN);
            fail(409, 'Les données ont été modifiées depuis un autre appareil.', [
                'code' => 'conflict',
                'version' => $store['version'],
                'updatedAt' => $store['updatedAt'],
                'updatedBy' => $store['updatedBy'],
            ]);
        }
        // copie de sécurité immédiate si l'envoi supprime beaucoup de choses (effacement, restauration d'un vieux fichier…)
        $count = function ($d) { return is_array($d) ? count($d['members'] ?? []) + count($d['transactions'] ?? []) : 0; };
        $shrinks = $count($b['data']) < $count($store['data']) * 0.8;
        backupIfDue(!empty($b['backup']) || $shrinks);
        $next = ['version' => (int)$store['version'] + 1, 'updatedAt' => date('c'), 'updatedBy' => $user, 'data' => $b['data']];
        writeJson(path('donnees.json'), $next);
        flock($lock, LOCK_UN);
        reply(200, ['ok' => true, 'version' => $next['version'], 'updatedAt' => $next['updatedAt']]);

    case 'users':
        requireUser();
        reply(200, ['ok' => true, 'users' => array_map(function ($u) {
            return ['name' => $u['name'], 'createdAt' => $u['createdAt'] ?? null];
        }, users())]);

    case 'addUser':
        if ($method !== 'POST') fail(405, 'Méthode non autorisée.');
        requireUser();
        $b = body();
        $name = trim((string)($b['user'] ?? ''));
        $pass = (string)($b['password'] ?? '');
        if (!validName($name)) fail(400, "Nom d'utilisateur invalide.");
        if ($err = validPassword($pass)) fail(400, $err);
        $all = users();
        foreach ($all as $u) if (lower($u['name']) === lower($name)) fail(409, 'Ce compte existe déjà.');
        $all[] = ['name' => $name, 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'createdAt' => date('c')];
        saveUsers($all);
        reply(200, ['ok' => true]);

    case 'removeUser':
        if ($method !== 'POST') fail(405, 'Méthode non autorisée.');
        $me = requireUser();
        $name = (string)(body()['user'] ?? '');
        if ($name === $me) fail(400, 'Vous ne pouvez pas supprimer votre propre compte.');
        $all = array_filter(users(), function ($u) use ($name) { return $u['name'] !== $name; });
        saveUsers($all);
        reply(200, ['ok' => true]);

    case 'password':
        if ($method !== 'POST') fail(405, 'Méthode non autorisée.');
        $me = requireUser();
        $b = body();
        if ($err = validPassword((string)($b['new'] ?? ''))) fail(400, $err);
        $all = users();
        foreach ($all as $i => $u) {
            if ($u['name'] === $me) {
                if (!password_verify((string)($b['current'] ?? ''), $u['hash'])) fail(400, 'Mot de passe actuel incorrect.');
                $all[$i]['hash'] = password_hash((string)$b['new'], PASSWORD_DEFAULT);
                saveUsers($all);
                reply(200, ['ok' => true]);
            }
        }
        fail(404, 'Compte introuvable.');

    case 'backups':
        requireUser();
        $list = glob(path('sauvegardes') . DIRECTORY_SEPARATOR . 'donnees-*.json') ?: [];
        rsort($list);
        reply(200, ['ok' => true, 'backups' => array_map(function ($f) {
            return ['file' => basename($f), 'date' => date('c', filemtime($f)), 'size' => filesize($f)];
        }, array_slice($list, 0, 50))]);

    case 'restore':
        if ($method !== 'POST') fail(405, 'Méthode non autorisée.');
        $user = requireUser();
        $file = basename((string)(body()['file'] ?? ''));
        if (!preg_match('/^donnees-\d{8}-\d{6}\.json$/', $file)) fail(400, 'Sauvegarde invalide.');
        $saved = readJson(path('sauvegardes') . DIRECTORY_SEPARATOR . $file, null);
        if (!$saved || !looksLikeAppData($saved['data'] ?? null)) fail(404, 'Sauvegarde introuvable ou illisible.');
        $lock = fopen(path('verrou'), 'c');
        flock($lock, LOCK_EX);
        $store = loadStore();
        backupIfDue(true); // l'état actuel est lui-même sauvegardé avant la restauration
        $next = ['version' => (int)$store['version'] + 1, 'updatedAt' => date('c'), 'updatedBy' => $user, 'data' => $saved['data']];
        writeJson(path('donnees.json'), $next);
        flock($lock, LOCK_UN);
        reply(200, ['ok' => true] + $next);

    default:
        fail(404, 'Action inconnue.');
}
