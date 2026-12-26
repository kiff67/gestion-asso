import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppData, AssoEvent, BankImportItem, DEFAULT_SETTINGS, Donation, Member, Settings, Subscription, Transaction, Category, CustomCategory, CategoryUse, PaymentMethod } from './types';
import { currentYear, uid } from './utils';
import { memberDisplayName } from './member';
import { CATEGORIES_VERSION, DEFAULT_CATEGORIES, migrateCategories } from './categories';

const STORAGE_KEY = 'gestion-asso-data-v1';

const year = currentYear();
const m1 = uid(), m2 = uid(), m3 = uid(), m4 = uid(), m5 = uid();
const s1 = uid(), s2 = uid();
const d1 = uid(), d2 = uid();

const inDays = (d: number, h = 18) => {
  const dt = new Date();
  dt.setDate(dt.getDate() + d);
  dt.setHours(h, 0, 0, 0);
  return dt.toISOString();
};

/** Données de démonstration chargées au premier lancement. */
export const demoData = (): AppData => ({
  settings: {
    ...DEFAULT_SETTINGS,
    openingBalance: 500,
    feeRates: [
      { id: 'normal', label: 'Normal', amount: 30 },
      { id: 'reduit', label: 'Réduit (étudiant, demandeur d’emploi)', amount: 15 },
      { id: 'famille', label: 'Famille', amount: 50 },
      { id: 'bienfaiteur', label: 'Membre bienfaiteur', amount: 100 },
    ],
    assoAddress: '5 place de la Mairie, 69000 Lyon',
    assoRegistration: 'RNA W691234567',
    assoEmail: 'contact@mon-asso.example.fr',
    signatoryName: 'Thomas Bernard',
    signatoryTitle: 'Trésorier',
    fiscalEnabled: true,
    assoPurpose: 'Animation de la vie locale et soutien aux familles du quartier',
  },
  donations: [
    { id: d1, receiptNumber: `F${year}-0001`, date: `${year}-05-14`, amount: 150, donorKind: 'particulier', memberId: m3, donorName: 'Lopez', donorFirstName: 'Sofia', donorAddress: '8 rue Garibaldi', donorPostalCode: '69003', donorCity: 'Lyon', donorEmail: 'sofia.lopez@example.fr', form: 'Déclaration de don manuel', nature: 'Numéraire', method: 'Virement, prélèvement, carte bancaire', description: '' },
    { id: d2, receiptNumber: `F${year}-0002`, date: `${year}-09-02`, amount: 500, donorKind: 'entreprise', memberId: m5, donorName: 'Boulangerie du Parc SARL', donorFirstName: '', donorAddress: '3 avenue du Parc', donorPostalCode: '69006', donorCity: 'Lyon', donorEmail: '', form: 'Déclaration de don manuel', nature: 'Numéraire', method: 'Chèque', description: '' },
  ],
  members: [
    { id: m1, firstName: 'Claire', lastName: 'Martin', email: 'claire.martin@example.fr', phone: '06 12 34 56 78', address: '12 rue des Lilas, Lyon', role: 'Président', joinDate: `${year - 3}-09-15`, notes: '', active: true },
    { id: m2, firstName: 'Thomas', lastName: 'Bernard', email: 'thomas.b@example.fr', phone: '06 98 76 54 32', address: '', role: 'Trésorier', joinDate: `${year - 2}-01-10`, notes: '', active: true },
    { id: m3, firstName: 'Sofia', lastName: 'Lopez', email: 'sofia.lopez@example.fr', phone: '07 11 22 33 44', address: '', role: 'Secrétaire', joinDate: `${year - 1}-03-02`, notes: 'Gère la newsletter', active: true },
    { id: m4, firstName: 'Lucas', lastName: 'Petit', email: 'lucas.petit@example.fr', phone: '', address: '', role: 'Membre', joinDate: `${year}-02-20`, notes: '', active: true, feeRateId: 'reduit' },
    {
      id: m5, kind: 'entreprise', companyName: 'Boulangerie du Parc SARL', siret: '12345678900012', website: 'www.boulangerie-du-parc.example.fr',
      firstName: '', lastName: '', email: 'contact@boulangerie-du-parc.example.fr', phone: '04 78 00 11 22', address: '3 avenue du Parc, 69006 Lyon',
      role: 'Membre', joinDate: `${year - 1}-06-01`, notes: 'Partenaire du vide-grenier', active: true, feeRateId: 'bienfaiteur',
      representatives: [
        { id: uid(), firstName: 'Anne', lastName: 'Klein', position: 'Gérante', email: 'anne.klein@boulangerie-du-parc.example.fr', phone: '06 45 67 89 10' },
        { id: uid(), firstName: 'Marc', lastName: 'Roth', position: 'Responsable communication', email: 'marc.roth@boulangerie-du-parc.example.fr', phone: '' },
      ],
    },
  ],
  subscriptions: [
    { id: s1, memberId: m1, year, amount: 30, date: `${year}-01-12`, method: 'Virement' },
    { id: s2, memberId: m2, year, amount: 30, date: `${year}-01-20`, method: 'Chèque' },
  ],
  events: [
    { id: uid(), title: 'Assemblée générale', date: inDays(14, 19), location: 'Salle des fêtes', description: 'Bilan moral et financier, élection du bureau.', capacity: 0, participantIds: [m1, m2, m3] },
    { id: uid(), title: 'Vide-grenier', date: inDays(30, 9), location: 'Place du marché', description: 'Stand buvette et tombola.', capacity: 20, participantIds: [m3] },
  ],
  transactions: [
    { id: uid(), type: 'recette', label: 'Cotisation Claire Martin', amount: 30, date: `${year}-01-12`, category: 'Cotisations', subscriptionId: s1 },
    { id: uid(), type: 'recette', label: 'Cotisation Thomas Bernard', amount: 30, date: `${year}-01-20`, category: 'Cotisations', subscriptionId: s2 },
    { id: uid(), type: 'recette', label: 'Don – Sofia Lopez', amount: 150, date: `${year}-05-14`, category: 'Dons', donationId: d1 },
    { id: uid(), type: 'recette', label: 'Don – Boulangerie du Parc SARL', amount: 500, date: `${year}-09-02`, category: 'Dons', donationId: d2 },
    { id: uid(), type: 'recette', label: 'Subvention municipale', amount: 800, date: `${year}-03-01`, category: 'Subventions' },
    { id: uid(), type: 'dépense', label: 'Assurance responsabilité civile', amount: 180, date: `${year}-02-05`, category: 'Assurance' },
    { id: uid(), type: 'dépense', label: 'Achat barnum', amount: 249.9, date: `${year}-04-18`, category: 'Matériel' },
  ],
});

const emptyData = (): AppData => ({
  settings: { ...DEFAULT_SETTINGS },
  members: [],
  subscriptions: [],
  events: [],
  transactions: [],
  donations: [],
  categories: [...DEFAULT_CATEGORIES],
  categoriesVersion: CATEGORIES_VERSION,
});

/** Numéro suivant dans une série : préfixe + 4 chiffres. */
const nextNumber = (existing: (string | undefined)[], prefix: string): string => {
  const max = existing
    .filter((n): n is string => !!n && n.startsWith(prefix))
    .reduce((m, n) => Math.max(m, Number(n.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
};

/** Reçus de cotisation : 2026-0001, 2026-0002… */
export const nextReceiptNumber = (subs: Subscription[], year: number): string =>
  nextNumber(subs.map((s) => s.receiptNumber), `${year}-`);

/** Reçus fiscaux (série distincte, année du don) : F2026-0001… */
export const nextFiscalNumber = (dons: Donation[], date: string): string =>
  nextNumber(dons.map((d) => d.receiptNumber), `F${date.slice(0, 4)}-`);

/** Nom affiché du donateur. */
export const donorLabel = (d: Pick<Donation, 'donorFirstName' | 'donorName'>): string =>
  [d.donorFirstName, d.donorName].filter(Boolean).join(' ');

/** Écriture de trésorerie liée à un don : seulement pour un don en numéraire. */
const donationTx = (d: Donation, id = uid()): Transaction[] =>
  d.nature === 'Numéraire'
    ? [{ id, type: 'recette', label: `Don – ${donorLabel(d)}`, amount: d.amount, date: d.date, category: 'Dons', donationId: d.id }]
    : [];

/**
 * Complète des données anciennes ou importées : nouveaux réglages par défaut,
 * numéros de reçu attribués aux cotisations qui n'en ont pas (par ordre de date).
 */
const normalizeData = (d: Partial<AppData>): AppData => {
  const base = { ...emptyData(), ...d };
  const subs = [...base.subscriptions];
  [...subs]
    .filter((s) => !s.receiptNumber)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((s) => {
      const i = subs.findIndex((x) => x.id === s.id);
      subs[i] = { ...s, receiptNumber: nextReceiptNumber(subs, s.year) };
    });
  const settings = { ...DEFAULT_SETTINGS, ...base.settings };
  // Anciennes données : un seul tarif (defaultFee) → devient le tarif « Normal »
  if (!Array.isArray(base.settings?.feeRates) || settings.feeRates.length === 0) {
    settings.feeRates = [{ id: 'normal', label: 'Normal', amount: settings.defaultFee }];
  }
  return { ...base, settings, subscriptions: subs, categories: migrateCategories(d), categoriesVersion: CATEGORIES_VERSION };
};

const load = (): AppData => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return normalizeData(demoData());
  try {
    return normalizeData(JSON.parse(raw));
  } catch (e) {
    // Données illisibles : on les met de côté au lieu de les écraser,
    // pour pouvoir les récupérer (Paramètres > Données, ou outils du navigateur).
    const backupKey = `${STORAGE_KEY}-sauvegarde-${new Date().toISOString()}`;
    try {
      localStorage.setItem(backupKey, raw);
    } catch {
      /* stockage plein : on ne peut rien faire de plus */
    }
    console.error(`Données illisibles, copie conservée sous « ${backupKey} »`, e);
    window.setTimeout(
      () =>
        window.alert(
          `Les données enregistrées n'ont pas pu être lues. Une copie a été conservée dans le navigateur sous le nom « ${backupKey} ».`,
        ),
      0,
    );
    return emptyData();
  }
};

export interface SubscriptionLink {
  memberId: string;
  year: number;
  method: PaymentMethod;
  rateLabel?: string;
}

const cotisationLabel = (year: number, m?: Member) => `Cotisation ${year} – ${m ? memberDisplayName(m) : ''}`;

interface Store extends AppData {
  saveMember: (m: Member) => void;
  deleteMember: (id: string) => void;
  addSubscription: (s: Omit<Subscription, 'id' | 'receiptNumber'>) => Subscription;
  deleteSubscription: (id: string) => void;
  /** Rattache une recette déjà saisie (ou importée) à un membre : crée la cotisation et son reçu. */
  linkSubscription: (txId: string, link: SubscriptionLink) => void;
  /** Change le membre d'une cotisation (erreur de rattachement) ; le numéro de reçu est conservé. */
  changeSubscriptionMember: (subId: string, link: SubscriptionLink) => void;
  /** Détache une cotisation de son membre : la cotisation disparaît, la recette reste en trésorerie. */
  unlinkSubscription: (subId: string) => void;
  saveEvent: (e: AssoEvent) => void;
  deleteEvent: (id: string) => void;
  toggleParticipant: (eventId: string, memberId: string) => void;
  saveTransaction: (t: Transaction) => void;
  deleteTransaction: (id: string) => void;
  saveDonation: (d: Omit<Donation, 'receiptNumber'> & { receiptNumber?: string }) => Donation;
  deleteDonation: (id: string) => void;
  updateSettings: (s: Settings) => void;
  replaceAll: (d: AppData) => void;
  addCategory: (c: CustomCategory) => void;
  /** Change l'usage d'une catégorie ajoutée (dépenses, recettes ou les deux). */
  setCategoryUse: (name: string, use: CategoryUse) => void;
  setReportNote: (year: number, text: string) => void;
  /** Renomme une catégorie ajoutée, et toutes les opérations qui l'utilisent. */
  renameCategory: (oldName: string, newName: string) => void;
  /** Supprime une catégorie ajoutée ; ses opérations passent dans `replacement`. */
  removeCategory: (name: string, replacement: Category) => void;
  /** Enregistre en une fois des lignes de relevé bancaire ; renvoie le nombre d'opérations créées. */
  importBank: (items: BankImportItem[]) => number;
  // valeurs dérivées
  balance: number;
  memberName: (id: string) => string;
  isUpToDate: (memberId: string, y?: number) => boolean;
}

const StoreContext = createContext<Store | null>(null);

const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

/** Données encore présentes dans ce navigateur (version sans serveur), pour les récupérer. */
export const readBrowserData = (): AppData | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeData(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
};

/** Vrai si ce sont les données de démonstration (adresses @example.fr). */
export const isDemoData = (d: AppData): boolean =>
  d.members.length > 0 && d.members.every((m) => !m.email || m.email.endsWith('example.fr'));

interface ProviderProps {
  children: React.ReactNode;
  /** Mode serveur : données chargées depuis le serveur… */
  initialData?: AppData | null;
  /** …et chaque modification lui est transmise. */
  onChange?: (d: AppData) => void;
}

export const StoreProvider: React.FC<ProviderProps> = ({ children, initialData, onChange }) => {
  const serverMode = !!onChange;
  // mode serveur sans données encore enregistrées : on part d'une base vide, jamais de la démo
  const [data, setData] = useState<AppData>(() =>
    serverMode ? normalizeData(initialData ?? emptyData()) : load(),
  );
  const first = useRef(true);

  useEffect(() => {
    if (serverMode) {
      if (first.current) {
        first.current = false; // les données viennent d'arriver du serveur : rien à renvoyer
        return;
      }
      onChange!(data);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const store = useMemo<Store>(() => {
    const memberMap = new Map(data.members.map((m) => [m.id, m]));
    const balance = data.transactions.reduce(
      (acc, t) => acc + (t.type === 'recette' ? t.amount : -t.amount),
      data.settings.openingBalance,
    );

    return {
      ...data,
      balance,
      memberName: (id) => {
        const m = memberMap.get(id);
        return m ? memberDisplayName(m) : 'Membre supprimé';
      },
      isUpToDate: (memberId, y = currentYear()) =>
        data.subscriptions.some((s) => s.memberId === memberId && s.year === y),

      saveMember: (m) => setData((d) => ({ ...d, members: upsert(d.members, m) })),
      deleteMember: (id) =>
        setData((d) => ({
          ...d,
          members: d.members.filter((m) => m.id !== id),
          events: d.events.map((e) => ({ ...e, participantIds: e.participantIds.filter((p) => p !== id) })),
          // les cotisations et écritures comptables sont conservées pour l'historique
        })),

      addSubscription: (s) => {
        const sub: Subscription = { ...s, id: uid(), receiptNumber: nextReceiptNumber(data.subscriptions, s.year) };
        setData((d) => {
          const m = d.members.find((x) => x.id === s.memberId);
          const tx: Transaction = {
            id: uid(),
            type: 'recette',
            label: cotisationLabel(s.year, m),
            amount: s.amount,
            date: s.date,
            category: 'Cotisations',
            subscriptionId: sub.id,
          };
          return { ...d, subscriptions: [...d.subscriptions, sub], transactions: [...d.transactions, tx] };
        });
        return sub;
      },
      linkSubscription: (txId, link) =>
        setData((d) => {
          const tx = d.transactions.find((t) => t.id === txId);
          if (!tx || tx.subscriptionId || tx.type !== 'recette') return d;
          const m = d.members.find((x) => x.id === link.memberId);
          const sub: Subscription = {
            id: uid(),
            memberId: link.memberId,
            year: link.year,
            amount: tx.amount,
            date: tx.date,
            method: link.method,
            rateLabel: link.rateLabel,
            receiptNumber: nextReceiptNumber(d.subscriptions, link.year),
          };
          const label = cotisationLabel(link.year, m);
          // le libellé d'origine (relevé bancaire…) est gardé dans le commentaire
          const note = tx.note || (tx.label && tx.label !== label ? `Libellé d'origine : ${tx.label}` : undefined);
          return {
            ...d,
            subscriptions: [...d.subscriptions, sub],
            transactions: d.transactions.map((t) =>
              t.id === txId ? { ...t, subscriptionId: sub.id, category: 'Cotisations', label, note } : t,
            ),
          };
        }),
      changeSubscriptionMember: (subId, link) =>
        setData((d) => {
          const m = d.members.find((x) => x.id === link.memberId);
          return {
            ...d,
            subscriptions: d.subscriptions.map((s) =>
              s.id === subId ? { ...s, memberId: link.memberId, year: link.year, method: link.method, rateLabel: link.rateLabel } : s,
            ),
            transactions: d.transactions.map((t) => (t.subscriptionId === subId ? { ...t, label: cotisationLabel(link.year, m) } : t)),
          };
        }),
      unlinkSubscription: (subId) =>
        setData((d) => ({
          ...d,
          subscriptions: d.subscriptions.filter((s) => s.id !== subId),
          transactions: d.transactions.map((t) => {
            if (t.subscriptionId !== subId) return t;
            const { subscriptionId: _omit, ...rest } = t;
            return rest;
          }),
        })),
      deleteSubscription: (id) =>
        setData((d) => ({
          ...d,
          subscriptions: d.subscriptions.filter((s) => s.id !== id),
          transactions: d.transactions.filter((t) => t.subscriptionId !== id),
        })),

      saveEvent: (e) => setData((d) => ({ ...d, events: upsert(d.events, e) })),
      deleteEvent: (id) => setData((d) => ({ ...d, events: d.events.filter((e) => e.id !== id) })),
      toggleParticipant: (eventId, memberId) =>
        setData((d) => ({
          ...d,
          events: d.events.map((e) =>
            e.id !== eventId
              ? e
              : {
                  ...e,
                  participantIds: e.participantIds.includes(memberId)
                    ? e.participantIds.filter((p) => p !== memberId)
                    : [...e.participantIds, memberId],
                },
          ),
        })),

      saveTransaction: (t) => setData((d) => ({ ...d, transactions: upsert(d.transactions, t) })),
      deleteTransaction: (id) =>
        setData((d) => {
          const tx = d.transactions.find((t) => t.id === id);
          return {
            ...d,
            transactions: d.transactions.filter((t) => t.id !== id),
            subscriptions: tx?.subscriptionId
              ? d.subscriptions.filter((s) => s.id !== tx.subscriptionId)
              : d.subscriptions,
            donations: tx?.donationId ? d.donations.filter((x) => x.id !== tx.donationId) : d.donations,
          };
        }),

      saveDonation: (input) => {
        const existing = data.donations.find((x) => x.id === input.id);
        const don: Donation = {
          ...input,
          // le numéro d'ordre ne change jamais une fois attribué
          receiptNumber: existing?.receiptNumber ?? nextFiscalNumber(data.donations, input.date),
        };
        setData((d) => {
          const oldTx = d.transactions.find((t) => t.donationId === don.id);
          return {
            ...d,
            donations: upsert(d.donations, don),
            transactions: [...d.transactions.filter((t) => t.donationId !== don.id), ...donationTx(don, oldTx?.id)],
          };
        });
        return don;
      },
      deleteDonation: (id) =>
        setData((d) => ({
          ...d,
          donations: d.donations.filter((x) => x.id !== id),
          transactions: d.transactions.filter((t) => t.donationId !== id),
        })),

      updateSettings: (s) => setData((d) => ({ ...d, settings: s })),
      replaceAll: (d) => setData(normalizeData(d)),
      addCategory: (c) =>
        setData((d) => ({ ...d, categories: [...(d.categories ?? []), { ...c, name: c.name.trim() }] })),
      setReportNote: (year, text) => setData((d) => ({ ...d, reportNotes: { ...(d.reportNotes ?? {}), [year]: text } })),
      setCategoryUse: (name, use) =>
        setData((d) => ({ ...d, categories: (d.categories ?? []).map((c) => (c.name === name ? { ...c, type: use } : c)) })),
      renameCategory: (oldName, newName) =>
        setData((d) => ({
          ...d,
          categories: (d.categories ?? []).map((c) => (c.name === oldName ? { ...c, name: newName.trim() } : c)),
          transactions: d.transactions.map((t) => (t.category === oldName ? { ...t, category: newName.trim() } : t)),
        })),
      removeCategory: (name, replacement) =>
        setData((d) => ({
          ...d,
          categories: (d.categories ?? []).filter((c) => c.name !== name),
          transactions: d.transactions.map((t) => (t.category === name ? { ...t, category: replacement } : t)),
        })),
      importBank: (items) => {
        setData((d) => {
          const known = new Set(d.transactions.map((t) => t.bankRef).filter(Boolean));
          const subscriptions = [...d.subscriptions];
          const transactions = [...d.transactions];
          items.forEach((it) => {
            if (known.has(it.bankRef)) return; // déjà importée
            known.add(it.bankRef);
            if (it.kind === 'operation') {
              transactions.push({
                id: uid(),
                type: it.amount >= 0 ? 'recette' : 'dépense',
                label: it.label,
                amount: Math.abs(it.amount),
                date: it.date,
                category: it.category,
                bankRef: it.bankRef,
              });
            } else {
              const m = d.members.find((x) => x.id === it.memberId);
              // numéro calculé sur la liste en cours : plusieurs cotisations importées d'un coup restent bien numérotées
              const s: Subscription = {
                id: uid(),
                memberId: it.memberId,
                year: it.year,
                amount: it.amount,
                date: it.date,
                method: 'Virement',
                rateLabel: it.rateLabel,
                receiptNumber: nextReceiptNumber(subscriptions, it.year),
              };
              subscriptions.push(s);
              transactions.push({
                id: uid(),
                type: 'recette',
                label: `Cotisation ${it.year} – ${m ? memberDisplayName(m) : ''}`,
                amount: it.amount,
                date: it.date,
                category: 'Cotisations',
                subscriptionId: s.id,
                bankRef: it.bankRef,
              });
            }
          });
          return { ...d, subscriptions, transactions };
        });
        return items.length;
      },
    };
  }, [data]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
};

export const useStore = (): Store => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore doit être utilisé dans <StoreProvider>');
  return ctx;
};

export { emptyData };
