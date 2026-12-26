import { useEffect, useMemo, useState } from 'react';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonList,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonTitle,
  IonToolbar,
  useIonToast,
} from '@ionic/react';
import { downloadOutline, printOutline } from 'ionicons/icons';
import { useStore } from '../data/store';
import { AnnualReportDocument, computeReport, printAnnualReport, REPORT_CSS } from '../components/AnnualReport';
import { currentYear, downloadFile, toCsv } from '../data/utils';

/** Bilan annuel imprimable pour l'assemblée générale. */
const ReportPage: React.FC = () => {
  const store = useStore();
  const [presentToast] = useIonToast();
  const years = useMemo(() => {
    const ys = new Set<number>([currentYear()]);
    store.transactions.forEach((t) => ys.add(Number(t.date.slice(0, 4))));
    return [...ys].filter((y) => y > 1900).sort((a, b) => b - a);
  }, [store.transactions]);
  // par défaut : l'exercice précédent en début d'année (période des assemblées générales), sinon l'année en cours
  const [year, setYear] = useState(() => (new Date().getMonth() < 6 && years.includes(currentYear() - 1) ? currentYear() - 1 : currentYear()));
  const [details, setDetails] = useState(false);
  const [note, setNote] = useState(store.reportNotes?.[year] ?? '');

  useEffect(() => setNote(store.reportNotes?.[year] ?? ''), [year]); // eslint-disable-line react-hooks/exhaustive-deps
  // le mot du trésorier est enregistré avec les données (une seconde après la frappe)
  useEffect(() => {
    if (note === (store.reportNotes?.[year] ?? '')) return;
    const t = window.setTimeout(() => store.setReportNote(year, note), 800);
    return () => window.clearTimeout(t);
  }, [note]); // eslint-disable-line react-hooks/exhaustive-deps

  const report = useMemo(() => computeReport(store, year), [store, year]);
  const options = { details, note };

  const print = () => {
    if (!printAnnualReport(store, report, options)) {
      presentToast({ message: "Impression impossible dans ce navigateur", duration: 2500, color: 'danger', position: 'top' });
    }
  };

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Bilan', String(year)],
      ['Solde au 1er janvier', report.opening.toFixed(2).replace('.', ',')],
      ['Recettes', report.income.toFixed(2).replace('.', ',')],
      ['Dépenses', report.expense.toFixed(2).replace('.', ',')],
      ['Résultat', (report.income - report.expense).toFixed(2).replace('.', ',')],
      ['Solde au 31 décembre', report.closing.toFixed(2).replace('.', ',')],
      [],
      ['Type', 'Catégorie', String(year), String(year - 1)],
      ...report.incomeByCat.map(([c, a, b]) => ['Recette', c, a.toFixed(2).replace('.', ','), b.toFixed(2).replace('.', ',')]),
      ...report.expenseByCat.map(([c, a, b]) => ['Dépense', c, a.toFixed(2).replace('.', ','), b.toFixed(2).replace('.', ',')]),
    ];
    downloadFile(`bilan-${year}.csv`, toCsv(rows.map((r) => r.map(String))), 'text/csv');
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/tresorerie" text="" />
          </IonButtons>
          <IonTitle>Bilan annuel</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={exportCsv} aria-label="Exporter le bilan en CSV">
              <IonIcon slot="icon-only" icon={downloadOutline} />
            </IonButton>
            <IonButton onClick={print}>
              <IonIcon slot="start" icon={printOutline} />
              Imprimer
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList inset className="report-options">
          <IonItem>
            <IonSelect label="Exercice" value={year} onIonChange={(e) => setYear(e.detail.value)}>
              {years.map((y) => <IonSelectOption key={y} value={y}>{y}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
          <IonItem>
            <IonTextarea
              label="Le mot du trésorier (facultatif, imprimé dans le bilan)"
              labelPlacement="stacked"
              autoGrow
              rows={3}
              placeholder="Faits marquants de l'année, explication des écarts, projets…"
              value={note}
              onIonInput={(e) => setNote(e.detail.value ?? '')}
            />
          </IonItem>
          <IonItem lines="none">
            <IonCheckbox checked={details} onIonChange={(e) => setDetails(e.detail.checked)} justify="start" labelPlacement="end">
              <span className="ion-text-wrap">Ajouter en annexe le détail de toutes les opérations</span>
            </IonCheckbox>
          </IonItem>
        </IonList>
        <div className="paper-backdrop report-preview">
          <style>{REPORT_CSS}</style>
          <div className="report-paper">
            <AnnualReportDocument data={store} report={report} options={options} />
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default ReportPage;
