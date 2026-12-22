import { useState } from "react";
import { motion } from "framer-motion";
import Card from "../../components/ui/Card";
import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";
import { fmtDate } from "../../utils/formatDate";
import { api } from "../../store/authStore";
import { useUIStore } from "../../store/uiStore";

const PaymentsPage = ({ transactions, onRefreshTransactions }) => {
  const { showToast } = useUIStore();
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundMode, setRefundMode] = useState("auto");
  const [statusAction, setStatusAction] = useState("none");
  const [sendMail, setSendMail] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const openRefundModal = (tx) => {
    const payId = String(tx?.razorpayPaymentId || tx?.paymentId || "");
    setRefundTarget(tx);
    setRefundAmount(String(Number(tx?.amount || 0)));
    setRefundMode(payId.startsWith("pay_") ? "auto" : "manual");
    setStatusAction("none");
    setSendMail(true);
    setRefundReason("");
  };

  const handleConfirmRefund = async () => {
    const appId = refundTarget?.application?._id || refundTarget?.application?.applicationId;
    if (!appId || submitting) return;
    const amt = Number(refundAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast("Enter a valid refund amount.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post(`/admin/applications/${appId}/cancel-refund`, {
        statusAction,
        issueRefund: true,
        amount: amt,
        reason: refundReason,
        refundMode,
        sendEmailNotification: sendMail,
      });
      if (data?.success) {
        showToast(data.message || "Refund processed successfully.", "success");
        setRefundTarget(null);
        await onRefreshTransactions?.();
      } else {
        showToast(data?.message || "Failed to process refund.", "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to process refund.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
    <Card>
      <div className="flex justify-between items-center mb-6">
        <h2 className="font-semibold text-text-primary">Payment Transactions</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/50 text-sm text-text-muted">
              <th className="py-3 px-4 font-medium">Date</th>
              <th className="py-3 px-4 font-medium">User</th>
              <th className="py-3 px-4 font-medium">Application ID</th>
              <th className="py-3 px-4 font-medium">Payment ID</th>
              <th className="py-3 px-4 font-medium">Amount</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {transactions.length === 0 ? (
              <tr>
                <td colSpan="7" className="py-8 text-center text-text-muted">No transactions found.</td>
              </tr>
            ) : (
              transactions.map((transaction) => (
                <tr key={transaction._id} className="border-b border-border/30 hover:bg-surface-2 transition-colors">
                  <td className="py-3 px-4 text-text-secondary">
                    {fmtDate(transaction.createdAt)}
                  </td>
                  <td className="py-3 px-4 text-text-primary font-medium">
                    {transaction.user?.name || "Unknown"}
                    <div className="text-xs text-text-muted font-normal">{transaction.user?.email || ""}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-text-secondary">
                    {transaction.application?.applicationId || transaction.application?._id || "N/A"}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-text-secondary">
                    <div>{transaction.razorpayPaymentId || transaction.paymentId || transaction.razorpayOrderId || "N/A"}</div>
                    {transaction.refundId && (
                      <div className="text-[11px] text-purple-400 mt-0.5">Refund: {transaction.refundId}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-medium text-text-primary">
                    ₹{Number(transaction.amount || 0).toLocaleString("en-IN")}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      transaction.status === "success"
                        ? "bg-emerald-500/10 text-emerald-400"
                        : transaction.status === "refunded" || transaction.status === "partial_refund"
                        ? "bg-purple-500/10 text-purple-400"
                        : transaction.status === "failed"
                        ? "bg-red-500/10 text-red-400"
                        : transaction.status === "cancelled"
                        ? "bg-slate-500/10 text-slate-300"
                        : "bg-amber-500/10 text-amber-400"
                    }`}>
                      {String(transaction.status || "pending").charAt(0).toUpperCase() + String(transaction.status || "pending").slice(1)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {(transaction.status === "success" || transaction.status === "partial_refund") && transaction.application ? (
                      <button
                        type="button"
                        onClick={() => openRefundModal(transaction)}
                        className="px-3 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Refund Money
                      </button>
                    ) : (
                      <span className="text-xs text-text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>

    <Modal
      isOpen={Boolean(refundTarget)}
      onClose={() => !submitting && setRefundTarget(null)}
      title="Issue Refund"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-2 p-3 text-xs space-y-1">
          <div>
            <span className="text-text-muted">Applicant: </span>
            <strong className="text-text-primary">{refundTarget?.user?.name || refundTarget?.user?.email || "User"}</strong>
          </div>
          <div>
            <span className="text-text-muted">Application: </span>
            <strong className="font-mono text-text-primary">{refundTarget?.application?.applicationId || refundTarget?.application?._id}</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-text-muted mb-1">Refund Amount (₹)</label>
            <input
              type="number"
              min={1}
              max={Number(refundTarget?.amount || 0) || undefined}
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-muted mb-1">Refund Mode</label>
            <select
              value={refundMode}
              onChange={(e) => setRefundMode(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text-primary"
            >
              <option value="auto">Razorpay Auto Refund</option>
              <option value="manual">Manual / Bank Transfer</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-muted mb-1">Reason / Note</label>
          <textarea
            rows={2}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="e.g. Refund processed to original payment source."
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text-primary"
          />
          <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={sendMail}
              onChange={(e) => setSendMail(e.target.checked)}
              className="h-4 w-4 accent-purple-500"
            />
            <span>Send Email Notification to Applicant</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" size="sm" disabled={submitting} onClick={() => setRefundTarget(null)}>
            Close
          </Button>
          <Button variant="danger" size="sm" loading={submitting} onClick={handleConfirmRefund}>
            Confirm Refund
          </Button>
        </div>
      </div>
    </Modal>
  </motion.div>
  );
};

export default PaymentsPage;
