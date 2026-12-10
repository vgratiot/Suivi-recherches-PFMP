import React from 'react';
import { FeuTricolore, StatutDemande, StatutDocument } from '../types';
import { getDemandeStatusClass, getDocumentStatusClass, getFeuBadgeClass, getFeuLabel } from '../utils/helpers';

export const FeuTricoloreBadge: React.FC<{ feu: FeuTricolore; compact?: boolean }> = ({ feu, compact = false }) => {
  const dotColor =
    feu === 'vert' ? 'bg-emerald-600' : feu === 'orange' ? 'bg-amber-500' : 'bg-red-600';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${getFeuBadgeClass(
        feu
      )}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
      {!compact && <span>{getFeuLabel(feu)}</span>}
      {compact && <span>{feu === 'vert' ? 'Confirmé' : feu === 'orange' ? 'En cours' : 'Aucune'}</span>}
    </span>
  );
};

export const DocumentStatusBadge: React.FC<{ statut: StatutDocument }> = ({ statut }) => (
  <span
    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${getDocumentStatusClass(
      statut
    )}`}
  >
    {statut}
  </span>
);

export const DemandeStatusBadge: React.FC<{ statut: StatutDemande }> = ({ statut }) => (
  <span
    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${getDemandeStatusClass(
      statut
    )}`}
  >
    {statut}
  </span>
);
