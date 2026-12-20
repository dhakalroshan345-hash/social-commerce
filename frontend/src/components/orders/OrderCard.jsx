import { PackageCheck, ReceiptText } from "lucide-react";
import { formatMoney } from "../../utils/money";

const orderSteps = ["pending", "accepted", "preparing", "packed", "shipped", "delivered"];

const OrderCard = ({ order, actions, showDelivery = true }) => (
	<article className="overflow-hidden rounded-3xl border border-white/10 bg-slate-900/70 shadow-xl shadow-black/10">
		<header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] p-4 sm:p-5">
			<div className="min-w-0">
				<p className="text-xs font-semibold uppercase tracking-[0.15em] text-cyan-200">{order.store.name}</p>
				<h2 className="mt-1 truncate text-base font-semibold text-white">{order.receiptNumber}</h2>
				<p className="mt-1 text-xs text-slate-500">
					{new Date(order.createdAt).toLocaleString()}
				</p>
			</div>
			<div className="flex items-center gap-2 rounded-full border border-cyan-200/15 bg-cyan-200/[0.06] px-3 py-1.5 text-xs font-medium capitalize text-cyan-100">
				<PackageCheck size={14} />
				{order.status}
			</div>
		</header>

		<div className="space-y-3 p-4 sm:p-5">
			{order.items.map((item) => (
				<div key={`${order._id}-${item._id || item.name}`} className="flex items-center gap-3">
					{item.imageUrl ? (
						<img src={item.imageUrl} alt="" className="h-12 w-12 rounded-xl bg-slate-800 object-cover" />
					) : (
						<div className="grid h-12 w-12 place-items-center rounded-xl bg-white/[0.05] text-slate-500">
							<ReceiptText size={17} />
						</div>
					)}
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-medium text-slate-100">{item.name}</p>
						<p className="mt-1 text-xs text-slate-400">
							{item.quantity} × {formatMoney(item.unitPriceMinor, item.currency)}
						</p>
					</div>
					<p className="shrink-0 text-sm font-medium text-white">
						{formatMoney(item.unitPriceMinor * item.quantity, item.currency)}
					</p>
				</div>
			))}
		</div>

		<div className="grid gap-3 border-t border-white/[0.08] p-4 sm:grid-cols-2 sm:p-5">
			<div className="rounded-2xl bg-white/[0.035] p-3">
				<p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Payment</p>
				<p className="mt-1 text-sm font-medium text-slate-200">Cash on delivery</p>
				<p className="mt-1 text-xs text-amber-200">Due on delivery · not yet paid</p>
			</div>
			<div className="rounded-2xl bg-white/[0.035] p-3 sm:text-right">
				<p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Order total</p>
				<p className="mt-1 text-lg font-semibold text-white">{formatMoney(order.totalMinor, order.currency)}</p>
				<p className="mt-1 text-xs text-slate-500">Receipt {order.receipt.receiptNumber}</p>
			</div>
		</div>

		{showDelivery && (
			<div className="border-t border-white/[0.08] px-4 py-4 sm:px-5">
				<p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Delivery details</p>
				<p className="mt-2 text-sm text-slate-200">{order.delivery.fullName} · {order.delivery.phone}</p>
				<p className="mt-1 text-sm leading-5 text-slate-400">
					{order.delivery.address}, {order.delivery.city}, {order.delivery.province}
				</p>
				{order.delivery.notes && <p className="mt-1 text-xs text-slate-500">Note: {order.delivery.notes}</p>}
			</div>
		)}

		<div className="border-t border-white/[0.08] px-4 py-4 sm:px-5">
			<p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Fulfillment history</p>
			<div className="flex flex-wrap gap-2">
				{orderSteps.map((step) => {
					const currentIndex = orderSteps.indexOf(order.status);
					const stepIndex = orderSteps.indexOf(step);
					const reached = currentIndex >= stepIndex && order.status !== "cancelled";
					return (
						<span
							key={step}
							className={`rounded-full border px-2.5 py-1 text-[10px] capitalize ${
								reached
									? "border-cyan-200/20 bg-cyan-200/[0.08] text-cyan-100"
									: "border-white/[0.07] text-slate-600"
							}`}
						>
							{step}
						</span>
					);
				})}
				{order.status === "cancelled" && (
					<span className="rounded-full border border-rose-200/20 bg-rose-200/[0.07] px-2.5 py-1 text-[10px] text-rose-200">
						cancelled
					</span>
				)}
			</div>
		</div>

		{actions && <div className="border-t border-white/[0.08] p-4 sm:px-5">{actions}</div>}
	</article>
);

export default OrderCard;
