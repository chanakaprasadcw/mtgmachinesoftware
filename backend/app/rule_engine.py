from __future__ import annotations

from dataclasses import dataclass

from .domain import Card, CardStatus, OutputBinConfig, SortProfile, SortRule


MANUAL_REVIEW_THRESHOLD = 0.85


@dataclass(frozen=True, slots=True)
class RoutingDecision:
    output_bin: int | None
    status: CardStatus
    reason: str


def _card_value(card: Card, field: str):
    if field == "name":
        return card.name
    if field == "price":
        return card.price
    if field == "rarity":
        return card.rarity
    if field == "set_code":
        return card.set_code
    return card.attributes.get(field)


def rule_matches(rule: SortRule, card: Card) -> bool:
    if rule.operator == "fallback":
        return True
    if rule.operator == "manual_review":
        return card.confidence < MANUAL_REVIEW_THRESHOLD or card.id.startswith("unknown-")

    value = _card_value(card, rule.field)
    if value is None:
        return False

    if rule.operator == "equals":
        return bool(rule.values) and str(value).casefold() == rule.values[0].casefold()

    if rule.operator == "in":
        allowed = {item.casefold() for item in rule.values}
        return str(value).casefold() in allowed

    if rule.operator == "range":
        if rule.field == "price" or isinstance(value, (int, float)):
            numeric_value = float(value)
            lower_ok = rule.min_value is None or numeric_value >= float(rule.min_value)
            upper_ok = rule.max_value is None or numeric_value < float(rule.max_value)
            return lower_ok and upper_ok

        text_value = str(value).casefold()
        lower_ok = rule.min_value is None or text_value >= str(rule.min_value).casefold()
        upper_ok = rule.max_value is None or text_value < str(rule.max_value).casefold()
        return lower_ok and upper_ok

    return False


def _ordered_bins(profile: SortProfile) -> list[OutputBinConfig]:
    return sorted(
        (item for item in profile.bins if item.enabled),
        key=lambda item: (item.priority, item.id),
    )


def route_card(card: Card, profile: SortProfile) -> RoutingDecision:
    bins = _ordered_bins(profile)

    if card.confidence < MANUAL_REVIEW_THRESHOLD or card.id.startswith("unknown-"):
        review_bin = next(
            (item for item in bins if item.rule.operator == "manual_review"),
            None,
        )
        if review_bin:
            return RoutingDecision(
                review_bin.id,
                CardStatus.MANUAL_REVIEW,
                f"Recognition confidence {card.confidence:.0%} requires review",
            )
        return RoutingDecision(
            None,
            CardStatus.MANUAL_REVIEW,
            f"Recognition confidence {card.confidence:.0%}; pause machine for operator review",
        )

    for bin_config in bins:
        if bin_config.rule.operator in {"manual_review", "fallback"}:
            continue
        if rule_matches(bin_config.rule, card):
            return RoutingDecision(
                bin_config.id,
                CardStatus.SORTED,
                f"Matched {bin_config.label}",
            )

    fallback = next(
        (item for item in bins if item.rule.operator == "fallback"),
        None,
    )
    if fallback:
        return RoutingDecision(
            fallback.id,
            CardStatus.UNMATCHED,
            "No configured rule matched; routed to fallback",
        )

    review_bin = next(
        (item for item in bins if item.rule.operator == "manual_review"),
        None,
    )
    if review_bin:
        return RoutingDecision(
            review_bin.id,
            CardStatus.MANUAL_REVIEW,
            "No configured rule matched; manual review required",
        )

    return RoutingDecision(None, CardStatus.UNMATCHED, "No output bin accepted the card")
