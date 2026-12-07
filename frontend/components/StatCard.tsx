/** A simple tile showing one big number with a label. */
export default function StatCard({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex flex-1 flex-col gap-2 rounded-xl border-2 border-tileBackground bg-tileBackground/20 p-5 text-white">
            <p className="text-sm uppercase tracking-wide text-white/70">{label}</p>
            <p className="text-4xl font-bold text-brand">{value}</p>
        </div>
    );
}
