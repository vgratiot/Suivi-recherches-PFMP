import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { StatutDemande, StatutDocument } from '../types';
import {
  buildElevesExportRows,
  daysBetween,
  exportElevesCSV,
  exportElevesPDF,
  getFeuTricoloreEleve,
} from '../utils/helpers';

const PIE_COLORS = ['#17365D', '#2E75B6', '#0284C7', '#6366F1', '#0D9488', '#D97706', '#16A34A'];

export const StatistiquesScreen: React.FC = () => {
  const {
    state,
    refreshState,
    currentUser,
    accessibleClasses,
    accessibleEleves,
    accessibleDocuments,
    accessibleDemandes,
    notify,
  } = useApp();

  const activeEleves = useMemo(
    () => accessibleEleves.filter((e) => e.statut === 'actif'),
    [accessibleEleves]
  );

  const classChartData = useMemo(() => {
    return accessibleClasses.map((cls) => {
      const students = activeEleves.filter((e) => e.classeId === cls.id);
      let confirmes = 0;
      let enCours = 0;
      let aucune = 0;
      students.forEach((s) => {
        const dems = accessibleDemandes.filter((d) => d.eleveId === s.id);
        const feu = getFeuTricoloreEleve(dems);
        if (feu === 'vert') confirmes++;
        else if (feu === 'orange') enCours++;
        else aucune++;
      });
      const total = students.length || 1;
      return {
        classe: cls.nom,
        'Stage confirmé': confirmes,
        'En cours': enCours,
        'Aucune demande': aucune,
        tauxPct: Math.round((confirmes / total) * 100),
      };
    });
  }, [accessibleClasses, activeEleves, accessibleDemandes]);

  const demandesByStatusData = useMemo(() => {
    const statuses: StatutDemande[] = [
      'À contacter',
      'Candidature envoyée',
      'Relance à faire',
      'Entretien',
      'Accord obtenu',
      'Refus',
      'Stage confirmé',
    ];
    return statuses
      .map((st) => ({
        name: st,
        value: accessibleDemandes.filter((d) => d.statut === st).length,
      }))
      .filter((item) => item.value > 0);
  }, [accessibleDemandes]);

  const docsChartData = useMemo(() => {
    const docStatuses: StatutDocument[] = ['À produire', 'Déposé', 'À corriger', 'Validé'];
    return docStatuses.map((st) => ({
      statut: st,
      CV: accessibleDocuments.filter((d) => d.type === 'CV' && d.statut === st).length,
      Lettre: accessibleDocuments.filter((d) => d.type === 'Lettre de motivation' && d.statut === st).length,
      Réponse: accessibleDocuments.filter((d) => d.type === 'Document réponse' && d.statut === st).length,
    }));
  }, [accessibleDocuments]);

  const summary = useMemo(() => {
    const confirmes = activeEleves.filter(
      (e) => getFeuTricoloreEleve(accessibleDemandes.filter((d) => d.eleveId === e.id)) === 'vert'
    ).length;
    const taux = activeEleves.length > 0 ? Math.round((confirmes / activeEleves.length) * 100) : 0;

    const demandesWithDate = accessibleDemandes.filter((d) => Boolean(d.dateEnvoi));
    const avgAge =
      demandesWithDate.length > 0
        ? Math.round(
            demandesWithDate.reduce((acc, d) => acc + Math.max(0, daysBetween(d.dateEnvoi)), 0) /
              demandesWithDate.length
          )
        : 0;

    return {
      taux,
      confirmes,
      totalEleves: activeEleves.length,
      totalDemandes: accessibleDemandes.length,
      avgAge,
    };
  }, [activeEleves, accessibleDemandes]);

  const handleExportPDF = async () => {
    const rows = buildElevesExportRows(
      activeEleves,
      state.utilisateurs,
      state.classes,
      state.groupes,
      accessibleDocuments,
      accessibleDemandes
    );
    exportElevesPDF(rows, 'Statistiques et bilan des stages par élève');
    if (currentUser) {
      await dataService.logAction(currentUser.id, 'EXPORT_DONNEES', `Export PDF statistique (${rows.length} élèves).`);
      await refreshState();
    }
    notify('Bilan PDF généré.', 'success');
  };

  const handleExportCSV = async () => {
    const rows = buildElevesExportRows(
      activeEleves,
      state.utilisateurs,
      state.classes,
      state.groupes,
      accessibleDocuments,
      accessibleDemandes
    );
    exportElevesCSV(rows, 'statistiques_stages_eleves.csv');
    if (currentUser) {
      await dataService.logAction(currentUser.id, 'EXPORT_DONNEES', `Export CSV statistique (${rows.length} élèves).`);
      await refreshState();
    }
    notify('Export CSV téléchargé.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#17365D]">Statistiques de suivi</h1>
          <p className="mt-1 text-sm text-slate-600">
            Indicateurs par classe, répartition des candidatures et avancement des documents.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap flex-1 sm:flex-none"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#17365D] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E4473] whitespace-nowrap flex-1 sm:flex-none"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Exporter le bilan PDF</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Taux global de stage confirmé</p>
          <p className="mt-2 text-2xl font-bold text-[#17365D] tabular-nums">
            {summary.taux}%{' '}
            <span className="text-sm font-normal text-slate-500">
              ({summary.confirmes}/{summary.totalEleves})
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Nombre total de candidatures</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.totalDemandes}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Ancienneté moyenne des demandes</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.avgAge} jours
          </p>
        </div>
      </div>

      {/* Graphiques Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Situation de stage par classe (élèves)
          </h2>
          <div className="h-72 sm:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="classe" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Stage confirmé" stackId="a" fill="#16A34A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="En cours" stackId="a" fill="#D97706" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Aucune demande" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Répartition des demandes par statut
          </h2>
          <div className="h-80 w-full">
            {demandesByStatusData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                Aucune demande enregistrée.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={demandesByStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="44%"
                    outerRadius={82}
                  >
                    {demandesByStatusData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [`${value ?? 0} demande(s)`, String(name ?? '')]}
                  />
                  <Legend
                    layout="horizontal"
                    verticalAlign="bottom"
                    align="center"
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Graphique Documents */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          État des documents par type et statut
        </h2>
        <div className="h-72 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={docsChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="statut" tick={{ fontSize: 11 }} interval={0} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="CV" fill="#17365D" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Lettre" fill="#2E75B6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Réponse" fill="#0D9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
