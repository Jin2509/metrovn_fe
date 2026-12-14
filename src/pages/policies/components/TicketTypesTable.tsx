import { money } from "@/lib/utils";
import { DataTable, Section } from "@/components/shared";
import { formatValidity } from "@/stores/admin";
import type { TicketType } from "@/pages/policies/policies.types";

export function TicketTypesTable({ ticketTypes }: { ticketTypes: TicketType[] }) {
  return (
    <Section title="Loại vé">
      <DataTable
        rows={ticketTypes}
        cols={[
          { h: "Loại", c: (ticketType) => ticketType.name },
          { h: "Thời hạn", c: formatValidity },
          {
            h: "Giá",
            c: (ticketType) => (ticketType.singleJourney ? "Theo km" : money(ticketType.price)),
          },
        ]}
      />
    </Section>
  );
}
