import type { PoolId } from '../types';
import { POOL_IDS, POOLS } from '../lib/pools';
import { Segmented } from './ui';

interface PoolSelectorProps {
  pool: PoolId;
  onChange: (pool: PoolId) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export function PoolSelector({
  pool,
  onChange,
  size = 'md',
  fullWidth = false,
  className = '',
}: PoolSelectorProps) {
  return (
    <Segmented
      ariaLabel="Pool format"
      value={pool}
      onChange={onChange}
      size={size}
      fullWidth={fullWidth}
      className={`pool-selector ${className}`.trim()}
      options={POOL_IDS.map((id) => ({
        value: id,
        label: id,
        ariaLabel: `${id} — ${POOLS[id].name}, ${POOLS[id].lengthLabel} lengths`,
        title: `${POOLS[id].name} · ${POOLS[id].lengthLabel} lengths`,
      }))}
    />
  );
}
