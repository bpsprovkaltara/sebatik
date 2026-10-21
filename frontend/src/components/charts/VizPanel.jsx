import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { ChartContainer } from "../ui/chart";

const isiSel = (value) =>
  value === null || value === undefined || value === ""
    ? "Belum tersedia"
    : value;

export function VizPanel({
  label,
  summary,
  config,
  table,
  tableLabel = "Lihat tabel data",
  collapseChartOnMobile = false,
  headingLevel = 2,
  legend,
  overlay,
  footer,
  children,
}) {
  const [chartOpen, setChartOpen] = useState(false);
  const Heading = `h${headingLevel}`;

  return (
    <section className="viz-panel" aria-label={label}>
      <Card className="viz-panel-card">
        <CardHeader>
          <CardTitle>
            <Heading>{label}</Heading>
          </CardTitle>
          {summary && <p className="viz-panel-summary">{summary}</p>}
        </CardHeader>
        <CardContent className="viz-panel-content">
          {table && (
            <Collapsible className="viz-panel-table">
              <CollapsibleTrigger className="viz-panel-disclosure">
                {tableLabel}
                <ChevronDown size={17} aria-hidden="true" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      {table.columns.map((column, columnIndex) => (
                        <TableHead
                          key={column.key}
                          scope="col"
                          className={
                            column.numeric || columnIndex ? "viz-numeric" : ""
                          }
                        >
                          {column.label}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {table.rows.map((row, index) => (
                      <TableRow key={row.key ?? index}>
                        {table.columns.map((column, columnIndex) => {
                          const Cell = columnIndex === 0 ? "th" : TableCell;
                          return (
                            <Cell
                              key={column.key}
                              scope={columnIndex === 0 ? "row" : undefined}
                              className={
                                column.numeric || columnIndex
                                  ? "viz-numeric"
                                  : ""
                              }
                            >
                              {isiSel(row[column.key])}
                            </Cell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CollapsibleContent>
            </Collapsible>
          )}
          {collapseChartOnMobile && (
            <button
              type="button"
              className="viz-panel-mobile-toggle"
              aria-expanded={chartOpen}
              onClick={() => setChartOpen((open) => !open)}
            >
              {chartOpen ? "Sembunyikan grafik" : "Tampilkan grafik"}
            </button>
          )}
          <div
            className="viz-panel-chart"
            data-mobile-collapsed={collapseChartOnMobile && !chartOpen}
          >
            {config ? (
              <ChartContainer config={config} className="viz-chart">
                {children}
              </ChartContainer>
            ) : (
              children
            )}
            {overlay && <div className="viz-panel-overlay">{overlay}</div>}
          </div>
          {legend && <div className="viz-panel-legend">{legend}</div>}
          {footer && <div className="viz-panel-footer">{footer}</div>}
        </CardContent>
      </Card>
    </section>
  );
}
