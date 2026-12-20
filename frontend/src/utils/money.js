export const formatMoney = (amountMinor, currency) => {
	const formatter = new Intl.NumberFormat(undefined, {
		style: "currency",
		currency,
	});
	const divisor = 10 ** formatter.resolvedOptions().maximumFractionDigits;
	return formatter.format(amountMinor / divisor);
};
