import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CircleCheck, CircleX, Clock3, Loader2 } from "lucide-react";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { getOrderStatus, type PublicOrder } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import { formatPrice } from "../../utils/format";
import { site } from "../../data/site";
import { formatDate } from "../../utils/access";
import { onIPhone } from "../../utils/device";

/** Cashfree returns the buyer here (?order_id=…). The server re-checks the order with Cashfree. */
export default function PaymentStatus() {
  const [params] = useSearchParams();
  const orderId = params.get("order_id") || "";
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [error, setError] = useState("");
  const [checks, setChecks] = useState(0);
  const { refresh, access } = useAuth();
  const plan = order?.kind === "plan";
  const ebook = order?.kind === "ebook";

  useEffect(() => {
    if (!orderId) { setError("No order was given."); return; }
    let cancelled = false;
    getOrderStatus(orderId)
      .then((o) => {
        if (cancelled) return;
        setOrder(o);
        // The paid course now shows as owned in the learner's account.
        if (o.status === "paid") void refresh();
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Could not check the payment."));
    return () => { cancelled = true; };
  }, [orderId, checks, refresh]);

  // The buyer left the checkout without paying (or every try failed), for example after tapping
  // Google Pay or PhonePe on an iPhone that doesn't have the app. Say so instead of "waiting".
  const notPaid = order?.status === "pending" && (order.attempt === "none" || order.attempt === "failed");

  // A just-finished UPI payment can take a few seconds to confirm.
  useEffect(() => {
    if (order?.status !== "pending" || checks >= 6) return;
    const t = setTimeout(() => setChecks((c) => c + 1), 4000);
    return () => clearTimeout(t);
  }, [order, checks]);

  const view = error
    ? { icon: <CircleX className="h-12 w-12 text-red-600" />, title: "We couldn't find this payment", body: error }
    : !order
      ? { icon: <Loader2 className="h-12 w-12 animate-spin text-ink-500" />, title: "Checking your payment…", body: "This takes a moment." }
      : order.status === "paid"
        ? {
            icon: <CircleCheck className="h-12 w-12 text-emerald-600" />,
            title: plan ? "Subscription active" : ebook ? "E-book purchased" : "Payment successful",
            body: plan
              ? `${formatPrice(order.amount)} paid. Every course and Speak with AI are open${access?.until ? ` until ${formatDate(access.until)}` : ""}.`
              : ebook
                ? `${order.courseTitle.replace(/^E-book: /, "")} is yours. ${formatPrice(order.amount)} paid. Read it online or download the PDF from E-books.`
                : `You're enrolled in ${order.courseTitle}. ${formatPrice(order.amount)} paid.`,
          }
        : notPaid
          ? {
              icon: <CircleX className="h-12 w-12 text-amber-600" />,
              title: order.attempt === "failed" ? "Payment didn't go through" : "Payment not completed",
              body: `No money was taken. Please try again.${onIPhone() ? " On iPhone, Google Pay or PhonePe only opens if that app is installed. If it doesn't open, choose UPI ID, card or net banking instead." : " You can pay with UPI ID, QR code, card or net banking."}`,
            }
        : order.status === "pending"
          ? { icon: <Clock3 className="h-12 w-12 text-amber-600" />, title: "Payment not finished yet", body: checks >= 6 ? "We haven't received the payment. If money left your account, it will be confirmed or refunded automatically." : "Waiting for confirmation from your bank…" }
          : { icon: <CircleX className="h-12 w-12 text-red-600" />, title: order.status === "refunded" ? "This payment was refunded" : "Payment failed", body: order.status === "refunded" ? "The amount is on its way back to you." : "No money was taken. You can try again." };

  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16">
      <Card className="w-full max-w-lg p-8 text-center">
        <div className="mx-auto grid place-items-center" aria-hidden="true">{view.icon}</div>
        <h1 className="mt-5 text-2xl font-bold sm:text-3xl" aria-live="polite">{view.title}</h1>
        <p className="mt-3 text-muted">{view.body}</p>
        {orderId && <p className="mt-4 text-xs text-muted">Order {orderId}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {order && (ebook
            ? <Button to="/ebooks">{order.status === "paid" ? "Open my e-books" : notPaid ? "Try again" : "Back to e-books"}</Button>
            : plan
            ? <Button to={order.status === "paid" ? "/learn/courses" : "/learn/billing"}>{order.status === "paid" ? "Go to my courses" : notPaid ? "Try again" : "Back to plans"}</Button>
            : <Button to={`/courses/${order.courseId}`}>{order.status === "paid" ? "Start the course" : notPaid ? "Try again" : "Back to the course"}</Button>)}
          <Button to="/contact" variant="outline">Contact {site.name}</Button>
        </div>
      </Card>
    </div>
  );
}
