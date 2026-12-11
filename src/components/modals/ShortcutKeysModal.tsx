import { PaintModalShell } from '../PaintModalShell';
import { SHORTCUT_KEYS_LIST } from '../../constants/palette';

interface ShortcutKeysModalProps {
  onClose: () => void;
}

export function ShortcutKeysModal({ onClose }: ShortcutKeysModalProps) {
  return (
    <PaintModalShell
      title="Shortcut Keys"
      onClose={onClose}
      widthClass="w-[540px]"
    >
      <div className="space-y-3">
        <div className="max-h-[380px] overflow-y-auto border border-[#D0D4DC] dark:border-[#3D4552] bg-white dark:bg-[#1A1E24]">
          <table className="w-full border-collapse text-[12px]">
            <thead className="sticky top-0 bg-[#F5F6F7] dark:bg-[#252A33] border-b border-[#D0D4DC] dark:border-[#3D4552]">
              <tr>
                <th className="text-left px-3 py-2 font-semibold w-36">
                  Shortcut
                </th>
                <th className="text-left px-3 py-2 font-semibold">Action</th>
                <th className="text-left px-3 py-2 font-semibold w-32">
                  Group
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#2C323D]">
              {SHORTCUT_KEYS_LIST.map((row) => (
                <tr
                  key={row.keys}
                  className="hover:bg-[#F5F8FC] dark:hover:bg-[#232933]"
                >
                  <td className="px-3 py-1.5 font-mono-tabular font-semibold text-[#1979CA] dark:text-blue-400 whitespace-nowrap">
                    {row.keys}
                  </td>
                  <td className="px-3 py-1.5">{row.action}</td>
                  <td className="px-3 py-1.5 text-[#666] dark:text-slate-400">
                    {row.category}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-24 h-7 border border-[#0078D7] bg-[#E1E1E1] dark:bg-[#2F3744] hover:bg-[#CCE4F7] dark:hover:bg-[#3A475C] font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </PaintModalShell>
  );
}
