import { useMemo, useRef, useState } from 'react';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  useIonToast,
} from '@ionic/react';
import { arrowBack, cloudUploadOutline, documentTextOutline, swapVertical } from 'ionicons/icons';
import { useStore } from '../data/store';
import { BankImportItem, Category, Member } from '../data/types';
import { categoriesFor } from '../data/categories';
import {
  BankLine,
  CsvMapping,
  CsvTable,
  csvToLines,
  decodeFile,
  guessCategory,
  guessMember,
  parseBankText,
} from '../data/bankImport';
import { compareMembers, memberDisplayName } from '../data/member';
import { euros, formatDate } from '../data/utils';

/** Classement choisi pour une ligne : une catégorie, ou « cotisation de tel membre ». */
type Target = Category | `cotis:${string}`;

interface Row {
  line: BankLine;
  selected: boolean;
  label: string;
  target: Target;
  /** exact : déjà importée ; probable : même date et même montant déjà saisis à la main */
  duplicate: 'exact' | 'probable' | null;
  suggestedMember?: Member;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const BankImportModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { transactions, members, subscriptions, settings, importBank, categories } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [presentToast] = useIonToast();

  const [step, setStep] = useState<'choose' | 'map' | 'review'>('choose');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [table, setTable] = useState<CsvTable | null>(null);
  const [mapping, setMapping] = useState<CsvMapping | null>(null);
  const [splitColumns, setSplitColumns] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [show, setShow] = useState<'toutes' | 'recettes' | 'depenses'>('toutes');

  const reset = () => {
    setStep('choose');
    setFileName('');
    setError('');
    setTable(null);
    setMapping(null);
    setRows([]);
    setSkipped(0);
    setShow('toutes');
    if (fileRef.current) fileRef.current.value = '';
  };

  const close = () => {
    reset();
    onClose();
  };

  const sortedMembers = useMemo(() => [...members].filter((m) => m.active).sort(compareMembers), [members]);

  /** Prépare l'aperçu : doublons, catégorie proposée, cotisation reconnue. */
  const buildRows = (lines: BankLine[]): Row[] => {
    const imported = new Set(transactions.map((t) => t.bankRef).filter(Boolean));
    return [...lines]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((line) => {
        let duplicate: Row['duplicate'] = null;
        if (imported.has(line.ref)) duplicate = 'exact';
        else if (
          transactions.some(
            (t) =>
              !t.bankRef &&
              t.date === line.date &&
              Math.abs(t.amount - Math.abs(line.amount)) < 0.005 &&
              (t.type === 'recette') === line.amount > 0,
          )
        )
          duplicate = 'probable';

        const category = guessCategory(line, transactions, categoriesFor(categories, line.amount > 0 ? 'recette' : 'dépense'));
        const member = guessMember(line, members);
        let target: Target = category;
        if (member && line.amount > 0) {
          const year = Number(line.date.slice(0, 4));
          const alreadyPaid = subscriptions.some((s) => s.memberId === member.id && s.year === year);
          const looksLikeFee =
            category === 'Cotisations' || settings.feeRates.some((r) => Math.abs(r.amount - line.amount) < 0.005);
          if (looksLikeFee && !alreadyPaid) target = `cotis:${member.id}`;
        }
        return { line, selected: duplicate === null, label: line.label, target, duplicate, suggestedMember: member };
      });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setFileName(file.name);
    try {
      const text = await decodeFile(file);
      const parsed = parseBankText(text);
      if (parsed.format === 'csv') {
        if (parsed.table.rows.length === 0) throw new Error('Aucune ligne trouvée dans ce fichier.');
        setTable(parsed.table);
        setMapping(parsed.mapping);
        setSplitColumns(parsed.mapping.amount < 0 && (parsed.mapping.debit >= 0 || parsed.mapping.credit >= 0));
        setStep('map');
      } else {
        if (parsed.lines.length === 0) throw new Error('Aucune opération trouvée dans ce fichier.');
        setRows(buildRows(parsed.lines));
        setSkipped(0);
        setStep('review');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fichier illisible.');
    }
  };

  // --- étape « colonnes » (CSV) ---
  const effectiveMapping: CsvMapping | null = mapping
    ? splitColumns
      ? { ...mapping, amount: -1 }
      : { ...mapping, debit: -1, credit: -1 }
    : null;
  const mappingOk =
    !!effectiveMapping &&
    effectiveMapping.date >= 0 &&
    effectiveMapping.label >= 0 &&
    (splitColumns ? effectiveMapping.debit >= 0 || effectiveMapping.credit >= 0 : effectiveMapping.amount >= 0);
  const csvPreview = useMemo(
    () => (table && effectiveMapping && mappingOk ? csvToLines(table, effectiveMapping) : { lines: [], skipped: 0 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, mapping, splitColumns],
  );

  const confirmMapping = () => {
    setRows(buildRows(csvPreview.lines));
    setSkipped(csvPreview.skipped);
    setStep('review');
  };

  // --- étape « aperçu » ---
  const setRow = (ref: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.line.ref === ref ? { ...r, ...patch } : r)));
  const visible = rows.filter(
    (r) => show === 'toutes' || (show === 'recettes' ? r.line.amount > 0 : r.line.amount < 0),
  );
  const selectable = visible.filter((r) => r.duplicate !== 'exact');
  const allSelected = selectable.length > 0 && selectable.every((r) => r.selected);
  const toggleAll = () => {
    const refs = new Set(selectable.map((r) => r.line.ref));
    setRows((rs) => rs.map((r) => (refs.has(r.line.ref) ? { ...r, selected: !allSelected } : r)));
  };
  const chosen = rows.filter((r) => r.selected && r.duplicate !== 'exact');
  const totalIn = chosen.filter((r) => r.line.amount > 0).reduce((s, r) => s + r.line.amount, 0);
  const totalOut = chosen.filter((r) => r.line.amount < 0).reduce((s, r) => s - r.line.amount, 0);
  const cotisCount = chosen.filter((r) => r.target.startsWith('cotis:')).length;
  const exactCount = rows.filter((r) => r.duplicate === 'exact').length;
  const probableCount = rows.filter((r) => r.duplicate === 'probable').length;
  const first = rows[0]?.line.date;
  const last = rows[rows.length - 1]?.line.date;

  const doImport = () => {
    const items: BankImportItem[] = chosen.map((r) => {
      if (r.target.startsWith('cotis:')) {
        const memberId = r.target.slice(6);
        const m = members.find((x) => x.id === memberId);
        const rate =
          settings.feeRates.find((x) => x.id === m?.feeRateId && Math.abs(x.amount - r.line.amount) < 0.005) ??
          settings.feeRates.find((x) => Math.abs(x.amount - r.line.amount) < 0.005);
        return {
          kind: 'cotisation',
          date: r.line.date,
          amount: r.line.amount,
          memberId,
          year: Number(r.line.date.slice(0, 4)),
          rateLabel: rate?.label,
          bankRef: r.line.ref,
        };
      }
      return {
        kind: 'operation',
        date: r.line.date,
        label: r.label.trim() || r.line.label,
        amount: r.line.amount,
        category: r.target as Category,
        bankRef: r.line.ref,
      };
    });
    importBank(items);
    presentToast({
      message: `${items.length} opération${items.length > 1 ? 's' : ''} importée${items.length > 1 ? 's' : ''}${
        cotisCount ? `, dont ${cotisCount} cotisation${cotisCount > 1 ? 's' : ''} avec reçu` : ''
      }`,
      duration: 3000,
      color: 'success',
      position: 'top',
    });
    close();
  };

  const columnSelect = (label: string, key: keyof CsvMapping, optional = false) =>
    table &&
    mapping && (
      <IonItem>
        <IonSelect
          label={label}
          interface="popover"
          value={mapping[key]}
          onIonChange={(e) => setMapping({ ...mapping, [key]: Number(e.detail.value) })}
        >
          {optional && <IonSelectOption value={-1}>— aucune —</IonSelectOption>}
          {table.headers.map((h, i) => (
            <IonSelectOption key={i} value={i}>
              {h}
              {table.rows[0]?.[i] ? ` (ex. ${table.rows[0][i].slice(0, 30)})` : ''}
            </IonSelectOption>
          ))}
        </IonSelect>
      </IonItem>
    );

  return (
    <IonModal isOpen={isOpen} onDidDismiss={close} className="bank-import">
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            {step === 'choose' ? (
              <IonButton onClick={close}>Fermer</IonButton>
            ) : (
              <IonButton onClick={() => (step === 'review' && table ? setStep('map') : reset())}>
                <IonIcon slot="start" icon={arrowBack} /> <span className="hide-sm">Retour</span>
              </IonButton>
            )}
          </IonButtons>
          <IonTitle>Importer un relevé</IonTitle>
        </IonToolbar>
        {step === 'review' && (
          <IonToolbar className="bank-toolbar">
            <IonSegment value={show} onIonChange={(e) => setShow(e.detail.value as typeof show)}>
              <IonSegmentButton value="toutes"><IonLabel>Toutes ({rows.length})</IonLabel></IonSegmentButton>
              <IonSegmentButton value="recettes"><IonLabel>Crédits</IonLabel></IonSegmentButton>
              <IonSegmentButton value="depenses"><IonLabel>Débits</IonLabel></IonSegmentButton>
            </IonSegment>
          </IonToolbar>
        )}
      </IonHeader>

      <IonContent className="ion-padding">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.txt,.ofx,.qfx,.qif,text/csv,application/x-ofx"
          hidden
          onChange={(e) => onFile(e.target.files?.[0])}
        />

        {step === 'choose' && (
          <div className="bank-choose">
            <IonIcon icon={documentTextOutline} className="bank-choose-icon" />
            <h2>Choisissez le relevé téléchargé depuis votre banque</h2>
            <p>
              Dans l'espace en ligne de votre banque, téléchargez l'historique du compte au format{' '}
              <strong>CSV</strong> (Excel / tableur), <strong>OFX</strong> (Money / Quicken) ou <strong>QIF</strong>.
              L'OFX est le plus fiable s'il est proposé.
            </p>
            <IonButton onClick={() => fileRef.current?.click()}>
              <IonIcon slot="start" icon={cloudUploadOutline} /> Choisir le fichier
            </IonButton>
            {error && (
              <IonNote color="danger" className="bank-error">
                {fileName} : {error}
              </IonNote>
            )}
            <IonNote className="bank-privacy">
              Le fichier est lu sur cet appareil uniquement : il n'est envoyé nulle part. Vous vérifiez chaque ligne
              avant l'enregistrement, et une ligne déjà importée n'est jamais ajoutée deux fois.
            </IonNote>
          </div>
        )}

        {step === 'map' && table && mapping && (
          <>
            <p className="bank-intro">
              <strong>{fileName}</strong> — {table.rows.length} lignes. Vérifiez les colonnes reconnues :
            </p>
            <IonList inset>
              {columnSelect('Date', 'date')}
              {columnSelect('Libellé', 'label')}
              {columnSelect('Complément de libellé', 'detail', true)}
              <IonItem>
                <IonSegment value={splitColumns ? 'split' : 'single'} onIonChange={(e) => setSplitColumns(e.detail.value === 'split')}>
                  <IonSegmentButton value="single"><IonLabel>Une colonne Montant</IonLabel></IonSegmentButton>
                  <IonSegmentButton value="split"><IonLabel>Débit / Crédit séparés</IonLabel></IonSegmentButton>
                </IonSegment>
              </IonItem>
              {splitColumns ? (
                <>
                  {columnSelect('Débit', 'debit', true)}
                  {columnSelect('Crédit', 'credit', true)}
                </>
              ) : (
                columnSelect('Montant', 'amount')
              )}
            </IonList>

            <IonList inset>
              <IonItem lines="full">
                <IonLabel>
                  <strong>Aperçu</strong> — {csvPreview.lines.length} opération{csvPreview.lines.length > 1 ? 's' : ''} lue
                  {csvPreview.lines.length > 1 ? 's' : ''}
                  {csvPreview.skipped > 0 && <IonNote> · {csvPreview.skipped} ligne(s) ignorée(s) (sans date ou sans montant)</IonNote>}
                </IonLabel>
              </IonItem>
              {csvPreview.lines.slice(0, 5).map((l) => (
                <IonItem key={l.ref}>
                  <IonLabel className="ion-text-wrap">
                    <p>{formatDate(l.date)}</p>
                    <h3>{l.label}</h3>
                  </IonLabel>
                  <span slot="end" className={`amount ${l.amount > 0 ? 'in' : 'out'}`}>
                    {l.amount > 0 ? '+' : '−'}{euros(Math.abs(l.amount))}
                  </span>
                </IonItem>
              ))}
              {!mappingOk && (
                <IonItem lines="none"><IonLabel color="danger">Choisissez les colonnes Date, Libellé et Montant.</IonLabel></IonItem>
              )}
            </IonList>
            <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
              Astuce : si les montants paraissent inversés (débits en vert), votre banque utilise des colonnes Débit / Crédit
              séparées — choisissez cette option ci-dessus.
            </IonNote>
          </>
        )}

        {step === 'review' && (
          <>
            <p className="bank-intro">
              <strong>{fileName}</strong>
              {first && last && <> — du {formatDate(first)} au {formatDate(last)}</>}
              {skipped > 0 && <> · {skipped} ligne(s) illisible(s) ignorée(s)</>}
            </p>
            {(exactCount > 0 || probableCount > 0) && (
              <IonNote className="bank-dup-note">
                {exactCount > 0 && <>{exactCount} ligne(s) déjà importée(s) : elles ne seront pas ajoutées. </>}
                {probableCount > 0 && (
                  <>
                    {probableCount} ligne(s) ressemblent à une opération déjà saisie (même date, même montant) : elles sont
                    décochées, cochez-les si ce n'est pas la même.
                  </>
                )}
              </IonNote>
            )}

            <div className="bank-table" role="table" aria-label="Opérations du relevé">
              <div className="bank-row bank-head" role="row">
                <IonCheckbox aria-label="Tout sélectionner" checked={allSelected} onIonChange={toggleAll} />
                <span>Date</span>
                <span>Libellé</span>
                <span>Classement</span>
                <span className="num">Montant</span>
              </div>
              {visible.map((r) => {
                const credit = r.line.amount > 0;
                return (
                  <div
                    key={r.line.ref}
                    role="row"
                    className={`bank-row${r.selected && r.duplicate !== 'exact' ? '' : ' off'}${r.duplicate ? ` dup-${r.duplicate}` : ''}`}
                  >
                    <IonCheckbox
                      aria-label={`Importer ${r.label}`}
                      checked={r.selected && r.duplicate !== 'exact'}
                      disabled={r.duplicate === 'exact'}
                      onIonChange={(e) => setRow(r.line.ref, { selected: e.detail.checked })}
                    />
                    <span className="bank-date">{formatDate(r.line.date)}</span>
                    <span className="bank-label">
                      <input
                        className="bank-label-input"
                        value={r.label}
                        aria-label="Libellé"
                        disabled={r.duplicate === 'exact' || r.target.startsWith('cotis:')}
                        onChange={(e) => setRow(r.line.ref, { label: e.target.value })}
                      />
                      {r.duplicate === 'exact' && <IonBadge color="medium">déjà importée</IonBadge>}
                      {r.duplicate === 'probable' && <IonBadge color="warning">déjà saisie ?</IonBadge>}
                      {r.target.startsWith('cotis:') && <IonBadge color="success">reçu de cotisation créé</IonBadge>}
                    </span>
                    <span className="bank-target">
                      <IonSelect
                        aria-label="Classement"
                        interface="popover"
                        value={r.target}
                        disabled={r.duplicate === 'exact'}
                        onIonChange={(e) => setRow(r.line.ref, { target: e.detail.value })}
                      >
                        {r.suggestedMember && credit && (
                          <IonSelectOption value={`cotis:${r.suggestedMember.id}`}>
                            Cotisation {r.line.date.slice(0, 4)} – {memberDisplayName(r.suggestedMember)}
                          </IonSelectOption>
                        )}
                        {categoriesFor(categories, credit ? 'recette' : 'dépense', r.target.startsWith('cotis:') ? undefined : r.target).map((c) => (
                          <IonSelectOption key={c} value={c}>{c}</IonSelectOption>
                        ))}
                        {credit &&
                          sortedMembers
                            .filter((m) => m.id !== r.suggestedMember?.id)
                            .map((m) => (
                              <IonSelectOption key={m.id} value={`cotis:${m.id}`}>
                                Cotisation {r.line.date.slice(0, 4)} – {memberDisplayName(m)}
                              </IonSelectOption>
                            ))}
                      </IonSelect>
                    </span>
                    <span className={`num amount ${credit ? 'in' : 'out'}`}>
                      {credit ? '+' : '−'}{euros(Math.abs(r.line.amount))}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </IonContent>

      {step === 'map' && (
        <IonFooter>
          <IonToolbar className="bank-footer">
            <IonButton slot="end" disabled={!mappingOk || csvPreview.lines.length === 0} onClick={confirmMapping}>
              Continuer
            </IonButton>
          </IonToolbar>
        </IonFooter>
      )}
      {step === 'review' && (
        <IonFooter>
          <IonToolbar className="bank-footer">
            <div className="bank-summary">
              <IonIcon icon={swapVertical} aria-hidden="true" />
              <span>
                <strong>{chosen.length}</strong> sélectionnée{chosen.length > 1 ? 's' : ''}
                <span className="amount in"> +{euros(totalIn)}</span>
                <span className="amount out"> −{euros(totalOut)}</span>
              </span>
            </div>
            <IonButton slot="end" disabled={chosen.length === 0} onClick={doImport}>
              Importer {chosen.length || ''}
            </IonButton>
          </IonToolbar>
        </IonFooter>
      )}
    </IonModal>
  );
};

export default BankImportModal;
