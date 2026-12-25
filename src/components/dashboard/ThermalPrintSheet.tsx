"use client";

import React from "react";
import type { OrderDTO, SerializedSettings } from "@/lib/types";
import { formatMoney } from "@/lib/format";

interface ThermalPrintSheetProps {
  order: OrderDTO | null;
  mode: "KOT" | "RECEIPT";
  settings: SerializedSettings;
}

export function ThermalPrintSheet({ order, mode, settings }: ThermalPrintSheetProps) {
  if (!order) return null;
  const widthClass = settings.thermalPaperWidth === "58mm" ? "thermal-58mm" : "thermal-80mm";

  return (
    <div className={`print-only ${widthClass} p-2`}>
      <div style={{ textAlign: "center", borderBottom: "1px dashed #000", paddingBottom: 6, marginBottom: 6 }}>
        <div style={{ fontWeight: 800, fontSize: "1.15em" }}>{settings.name}</div>
        {mode === "RECEIPT" && settings.gstin && (
          <div style={{ fontSize: "0.85em" }}>GSTIN: {settings.gstin}</div>
        )}
        <div style={{ fontWeight: 700, marginTop: 4 }}>
          {mode === "KOT" ? `*** KITCHEN KOT #${order.kotNumber} ***` : `TAX INVOICE #${order.orderNumber}`}
        </div>
        <div style={{ fontSize: "0.85em" }}>
          {order.table ? `Table: ${order.table.code}` : order.source} • {new Date(order.createdAt).toLocaleString()}
        </div>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 6 }}>
        <thead>
          <tr style={{ borderBottom: "1px dashed #000", textAlign: "left" }}>
            <th style={{ padding: "2px 0" }}>Item</th>
            <th style={{ textAlign: "center", width: 28 }}>Qty</th>
            {mode === "RECEIPT" && <th style={{ textAlign: "right", width: 58 }}>Amt</th>}
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td style={{ padding: "3px 0" }}>{item.name}</td>
              <td style={{ textAlign: "center", fontWeight: 700 }}>{item.quantity}</td>
              {mode === "RECEIPT" && (
                <td style={{ textAlign: "right" }}>
                  {formatMoney(item.lineTotal, settings.currencySymbol, settings.locale)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {order.notes && (
        <div style={{ borderTop: "1px dashed #000", paddingTop: 4, fontSize: "0.9em" }}>
          <strong>Note:</strong> {order.notes}
        </div>
      )}

      {mode === "RECEIPT" && (
        <div style={{ borderTop: "1px dashed #000", paddingTop: 6, marginTop: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Subtotal</span>
            <span>{formatMoney(order.subtotal, settings.currencySymbol, settings.locale)}</span>
          </div>
          {order.discountAmt > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Discount</span>
              <span>-{formatMoney(order.discountAmt, settings.currencySymbol, settings.locale)}</span>
            </div>
          )}
          {settings.gstEnabled && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>GST ({settings.gstPercent}%)</span>
              <span>{formatMoney(order.taxAmt, settings.currencySymbol, settings.locale)}</span>
            </div>
          )}
          {order.tipAmt > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Tip</span>
              <span>{formatMoney(order.tipAmt, settings.currencySymbol, settings.locale)}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "1.1em", borderTop: "1px solid #000", marginTop: 4, paddingTop: 4 }}>
            <span>TOTAL</span>
            <span>{formatMoney(order.total, settings.currencySymbol, settings.locale)}</span>
          </div>
          <div style={{ textAlign: "center", marginTop: 8, fontSize: "0.85em" }}>
            {settings.receiptFooter}
          </div>
        </div>
      )}
    </div>
  );
}
