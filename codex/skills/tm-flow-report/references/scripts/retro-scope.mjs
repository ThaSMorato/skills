// How a retro names the tickets it covers: nothing for every ticket, a feature for all of its
// tickets, or `<feature>/<NN-slug>` for one. The scripts a retro runs select by the same rule.

export const ticketIdOf = (ticket) => `${ticket.feature}/${ticket.slug}`

export const isInScope = (scope, ticket) => scope.length === 0 || scope.includes(ticket.feature) || scope.includes(ticketIdOf(ticket))
