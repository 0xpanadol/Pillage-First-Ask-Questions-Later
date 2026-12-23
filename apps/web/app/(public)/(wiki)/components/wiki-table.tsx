import type { ReactNode } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

export type WikiTableColumn<Row> = {
  id: string;
  header: ReactNode;
  renderCell: (row: Row) => ReactNode;
};

type WikiTableProps<Row> = {
  // Describes the table to those who can't see what surrounds it.
  caption: string;
  // The first column names the row.
  columns: readonly [WikiTableColumn<Row>, ...WikiTableColumn<Row>[]];
  rows: readonly Row[];
  getRowId: (row: Row) => string | number;
};

// Stays in sight while the rest of the table is scrolled on a narrow screen.
const rowHeaderClassName =
  'text-start max-sm:sticky max-sm:start-0 max-sm:bg-background max-sm:after:absolute max-sm:after:inset-y-0 max-sm:after:end-0 max-sm:after:w-px max-sm:after:bg-border';

export const WikiTable = <Row,>({
  caption,
  columns,
  rows,
  getRowId,
}: WikiTableProps<Row>) => {
  const [rowHeaderColumn, ...cellColumns] = columns;

  return (
    <div
      // Without a position of its own, hidden texts of headers would widen the page
      className="relative overflow-x-auto"
    >
      <Table className="table-auto! w-full! text-sm">
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow>
            <TableHeaderCell
              className={rowHeaderClassName}
              scope="col"
            >
              {rowHeaderColumn.header}
            </TableHeaderCell>
            {cellColumns.map(({ id, header }) => (
              <TableHeaderCell
                key={id}
                scope="col"
              >
                {header}
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={getRowId(row)}>
              <TableHeaderCell
                className={rowHeaderClassName}
                scope="row"
              >
                {rowHeaderColumn.renderCell(row)}
              </TableHeaderCell>
              {cellColumns.map(({ id, renderCell }) => (
                <TableCell key={id}>{renderCell(row)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
