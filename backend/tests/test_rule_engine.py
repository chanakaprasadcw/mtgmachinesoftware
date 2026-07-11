from app.domain import Card, OutputBinConfig, SortProfile, SortRule
from app.rule_engine import route_card, rule_matches


def card(**overrides) -> Card:
    values = {
        "id": "mtg-test",
        "game_id": "mtg",
        "name": "Lightning Bolt",
        "set_code": "STA",
        "collector_number": "42",
        "rarity": "Uncommon",
        "price": 1.25,
        "confidence": 0.98,
        "attributes": {"color": "Red", "card_type": "Instant"},
    }
    values.update(overrides)
    return Card(**values)


def bins_with(*configured: OutputBinConfig) -> list[OutputBinConfig]:
    by_id = {item.id: item for item in configured}
    return [
        by_id.get(
            index,
            OutputBinConfig(
                id=index,
                label=f"Unused {index}",
                enabled=False,
                priority=index,
                rule=SortRule(field="fallback", operator="fallback"),
            ),
        )
        for index in range(1, 21)
    ]


def test_text_range_is_lower_inclusive_and_upper_exclusive():
    rule = SortRule(field="name", operator="range", min_value="l", max_value="m")
    assert rule_matches(rule, card())
    assert not rule_matches(rule, card(name="Mox Amber"))


def test_numeric_price_range():
    rule = SortRule(field="price", operator="range", min_value=1, max_value=5)
    assert rule_matches(rule, card(price=1))
    assert not rule_matches(rule, card(price=5))


def test_game_specific_enum_rule():
    rule = SortRule(field="color", operator="in", values=["Red", "Blue"])
    assert rule_matches(rule, card())
    assert not rule_matches(rule, card(attributes={"color": "Green"}))


def test_priority_is_deterministic():
    profile = SortProfile(
        id="priority",
        game_id="mtg",
        name="Priority",
        description="test",
        bins=bins_with(
            OutputBinConfig(id=1, label="Price", priority=20, rule=SortRule(field="price", operator="range", min_value=0, max_value=5)),
            OutputBinConfig(id=2, label="Red", priority=10, rule=SortRule(field="color", operator="in", values=["Red"])),
            OutputBinConfig(id=20, label="Review", priority=999, rule=SortRule(field="confidence", operator="manual_review")),
        ),
    )
    result = route_card(card(), profile)
    assert result.output_bin == 2
    assert result.status == "sorted"


def test_low_confidence_always_uses_review_bin():
    profile = SortProfile(
        id="review",
        game_id="mtg",
        name="Review",
        description="test",
        bins=bins_with(
            OutputBinConfig(id=1, label="All prices", priority=1, rule=SortRule(field="price", operator="range", min_value=0)),
            OutputBinConfig(id=20, label="Review", priority=999, rule=SortRule(field="confidence", operator="manual_review")),
        ),
    )
    result = route_card(card(confidence=0.5), profile)
    assert result.output_bin == 20
    assert result.status == "manual_review"


def test_low_confidence_pauses_when_all_twenty_bins_are_alphabetical():
    alphabetical_bins = []
    for index in range(1, 21):
        start = chr(ord("a") + min(index - 1, 25))
        end = chr(ord(start) + 1) if start != "z" else "zzzz"
        alphabetical_bins.append(
            OutputBinConfig(
                id=index,
                label=start.upper(),
                priority=index,
                rule=SortRule(field="name", operator="range", min_value=start, max_value=end),
            )
        )
    profile = SortProfile(
        id="alphabetical-no-review",
        game_id="mtg",
        name="Alphabetical",
        description="test",
        bins=alphabetical_bins,
    )
    result = route_card(card(confidence=0.5), profile)
    assert result.output_bin is None
    assert result.status == "manual_review"
    assert "pause machine" in result.reason


def test_unmatched_card_uses_fallback():
    profile = SortProfile(
        id="fallback",
        game_id="mtg",
        name="Fallback",
        description="test",
        bins=bins_with(
            OutputBinConfig(id=1, label="Mythic", priority=1, rule=SortRule(field="rarity", operator="in", values=["Mythic"])),
            OutputBinConfig(id=19, label="Fallback", priority=900, rule=SortRule(field="fallback", operator="fallback")),
            OutputBinConfig(id=20, label="Review", priority=999, rule=SortRule(field="confidence", operator="manual_review")),
        ),
    )
    result = route_card(card(rarity="Common"), profile)
    assert result.output_bin == 19
    assert result.status == "unmatched"
