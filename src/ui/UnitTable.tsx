import { traitLabel } from '../data/traits';
import type { Unit } from '../engine/types';

/** Stats effectives (synergies et boons inclus) des combattants. */
export function UnitTable({ units }: { units: Unit[] }) {
  return (
    <table className="roster">
      <thead>
        <tr>
          <th>Perso</th>
          <th>Traits</th>
          <th>PV</th>
          <th>ATK</th>
          <th>DEF</th>
          <th>VIT</th>
          <th>Portée</th>
        </tr>
      </thead>
      <tbody>
        {units.map((u) => (
          <tr key={u.uid} className={`${u.side} ${u.pv === 0 ? 'ko' : ''}`}>
            <td>
              {u.emoji} {u.name}
            </td>
            <td>{u.traits.map(traitLabel).join(', ')}</td>
            <td>
              {u.pv}/{u.maxPv}
            </td>
            <td>{u.atk}</td>
            <td>{u.def}</td>
            <td>{u.vit}</td>
            <td>{u.portee}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
