import { ArrowRight, LightBulb } from 'iconoir-react';

export default function FeatureRequestsPanel({ requests = [], onBrowseReviews }) {
  return (
    <section className="rounded-xl border border-[#E4E7E4] bg-white p-6">
      <div className="flex items-baseline justify-between gap-2 border-b border-[#ECEEEB] pb-4">
        <div>
          <h2 className="text-[17px] font-semibold text-[#141817]">
            What customers are asking for
          </h2>
          <p className="mt-0.5 text-[13px] text-[#4B5553]">
            Explicit improvements or missing features requested in reviews.
          </p>
        </div>
        <span className="tabular-nums text-[13px] font-medium text-[#4B5553]">
          {requests.length} request{requests.length === 1 ? '' : 's'}
        </span>
      </div>

      {requests.length === 0 ? (
        <div className="py-10 text-center text-sm text-[#5A6260]">
          No explicit feature requests found in this sample yet.
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-[#ECEEEB]">
          {requests.map((item) => (
            <li key={item.request} className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <LightBulb className="mt-0.5 h-4 w-4 shrink-0 text-[#0D6E6E]" />
                <span className="text-[15px] font-medium text-[#141817]">{item.request}</span>
              </div>
              <button
                type="button"
                onClick={() => onBrowseReviews?.()}
                className="group inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#F6F7F5] px-3 py-1 text-[13px] font-medium text-[#2E3533] hover:bg-[#E8F3F3] hover:text-[#0A4D4D]"
              >
                <span className="tabular-nums">{item.count}</span>
                <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
