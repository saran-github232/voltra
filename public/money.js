const inr=new Intl.NumberFormat('en-IN',{
 style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2
})

// Product prices and minimum spends are rupees. Quotes arrive in paise.
export const money=rupees=>inr.format(rupees)
