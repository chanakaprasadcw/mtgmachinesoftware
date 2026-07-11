from __future__ import annotations

from copy import deepcopy

from .domain import GameProfile, OutputBinConfig, SortField, SortProfile, SortRule


GAME_PROFILES: list[GameProfile] = [
    GameProfile(
        id="mtg",
        name="Magic: The Gathering",
        short_name="MTG",
        accent="#f97316",
        catalog_source="Scryfall",
        recognition_status="integration_ready",
        sort_fields=[
            SortField(key="name", label="Card name", data_type="text"),
            SortField(key="price", label="Market price", data_type="number"),
            SortField(key="rarity", label="Rarity", data_type="enum", values=["Common", "Uncommon", "Rare", "Mythic"]),
            SortField(key="set_code", label="Set code", data_type="text"),
            SortField(key="color", label="Color identity", data_type="enum", values=["White", "Blue", "Black", "Red", "Green", "Multi", "Colorless"]),
            SortField(key="card_type", label="Card type", data_type="enum", values=["Creature", "Instant", "Sorcery", "Artifact", "Enchantment", "Planeswalker", "Land"]),
        ],
    ),
    GameProfile(
        id="pokemon",
        name="Pokémon Trading Card Game",
        short_name="Pokémon",
        accent="#eab308",
        catalog_source="Pokémon TCG catalog adapter",
        recognition_status="catalog_ready",
        sort_fields=[
            SortField(key="name", label="Card name", data_type="text"),
            SortField(key="price", label="Market price", data_type="number"),
            SortField(key="rarity", label="Rarity", data_type="enum", values=["Common", "Uncommon", "Rare", "Double Rare", "Illustration Rare", "Special Illustration Rare"]),
            SortField(key="set_code", label="Set code", data_type="text"),
            SortField(key="energy_type", label="Energy type", data_type="enum", values=["Grass", "Fire", "Water", "Lightning", "Psychic", "Fighting", "Darkness", "Metal", "Dragon", "Colorless"]),
            SortField(key="card_type", label="Card type", data_type="enum", values=["Pokémon", "Trainer", "Energy"]),
            SortField(key="regulation_mark", label="Regulation mark", data_type="enum", values=["E", "F", "G", "H", "I"]),
        ],
    ),
    GameProfile(
        id="yugioh",
        name="Yu-Gi-Oh! Trading Card Game",
        short_name="Yu-Gi-Oh!",
        accent="#a855f7",
        catalog_source="Yu-Gi-Oh! catalog adapter",
        recognition_status="catalog_ready",
        sort_fields=[
            SortField(key="name", label="Card name", data_type="text"),
            SortField(key="price", label="Market price", data_type="number"),
            SortField(key="rarity", label="Rarity", data_type="enum", values=["Common", "Rare", "Super Rare", "Ultra Rare", "Secret Rare", "Prismatic Secret Rare"]),
            SortField(key="set_code", label="Set code", data_type="text"),
            SortField(key="attribute", label="Attribute", data_type="enum", values=["DARK", "LIGHT", "EARTH", "WATER", "FIRE", "WIND", "DIVINE", "SPELL", "TRAP"]),
            SortField(key="card_type", label="Card type", data_type="enum", values=["Monster", "Spell", "Trap"]),
            SortField(key="level", label="Level/rank", data_type="number"),
        ],
    ),
]


# Calculated from current official/public catalog name volumes using
# backend/scripts/analyze_alphabet_distribution.py. Each profile contains six
# adjacent pairs and fourteen single letters, filling all twenty outputs.
ALPHABET_GROUPS: dict[str, list[str]] = {
    "mtg": [
        "A", "B", "C", "D", "E", "F", "G", "H", "I-J", "K",
        "L", "M", "N-O", "P-Q", "R", "S", "T", "U-V", "W-X", "Y-Z",
    ],
    "pokemon": [
        "A", "B", "C", "D", "E", "F", "G", "H-I", "J-K", "L",
        "M", "N-O", "P", "Q-R", "S", "T", "U", "V", "W-X", "Y-Z",
    ],
    "yugioh": [
        "A", "B", "C", "D", "E", "F", "G", "H-I", "J-K", "L",
        "M", "N-O", "P", "Q", "R", "S", "T", "U-V", "W-X", "Y-Z",
    ],
}


def _empty_bins() -> list[OutputBinConfig]:
    return [
        OutputBinConfig(
            id=index,
            label=f"Output {index:02}",
            enabled=False,
            priority=index,
            rule=SortRule(field="fallback", operator="fallback"),
        )
        for index in range(1, 21)
    ]


def _review_bin(bins: list[OutputBinConfig]) -> None:
    bins[19] = OutputBinConfig(
        id=20,
        label="Manual review",
        enabled=True,
        capacity=100,
        priority=999,
        rule=SortRule(field="confidence", operator="manual_review"),
    )


def _alphabetical_profile(game_id: str) -> SortProfile:
    bins = _empty_bins()
    for index, group in enumerate(ALPHABET_GROUPS[game_id], start=1):
        start_letter = group[0]
        end_letter = group[-1]
        upper_boundary = (
            "zzzz"
            if end_letter == "Z"
            else chr(ord(end_letter) + 1).lower()
        )
        bins[index - 1] = OutputBinConfig(
            id=index,
            label=group.replace("-", "–"),
            enabled=True,
            capacity=250,
            priority=index,
            rule=SortRule(
                field="name",
                operator="range",
                min_value=start_letter.lower(),
                max_value=upper_boundary,
            ),
        )
    return SortProfile(
        id=f"{game_id}-alphabetical",
        game_id=game_id,
        name="Alphabetical",
        description="Use all twenty outputs for game-balanced A–Z groups; uncertain cards pause for operator review.",
        bins=bins,
    )


def _price_profile(game_id: str) -> SortProfile:
    bins = _empty_bins()
    ranges = [
        ("Under $1", 0, 1),
        ("$1 – $5", 1, 5),
        ("$5 – $20", 5, 20),
        ("$20 – $100", 20, 100),
        ("$100+", 100, None),
    ]
    for index, (label, start, end) in enumerate(ranges, start=1):
        bins[index - 1] = OutputBinConfig(
            id=index,
            label=label,
            enabled=True,
            capacity=250,
            priority=index,
            rule=SortRule(field="price", operator="range", min_value=start, max_value=end),
        )
    _review_bin(bins)
    return SortProfile(
        id=f"{game_id}-price",
        game_id=game_id,
        name="Market price",
        description="Sort by configurable market-price bands from the selected game's local price cache.",
        bins=bins,
    )


def _enum_profile(game_id: str, field: str, name: str, description: str, values: list[str]) -> SortProfile:
    bins = _empty_bins()
    for index, value in enumerate(values[:19], start=1):
        bins[index - 1] = OutputBinConfig(
            id=index,
            label=value,
            enabled=True,
            capacity=250,
            priority=index,
            rule=SortRule(field=field, operator="in", values=[value]),
        )
    _review_bin(bins)
    return SortProfile(
        id=f"{game_id}-{field}",
        game_id=game_id,
        name=name,
        description=description,
        bins=bins,
    )


def get_game_profiles() -> list[GameProfile]:
    return deepcopy(GAME_PROFILES)


def get_game_profile(game_id: str) -> GameProfile | None:
    return next((deepcopy(item) for item in GAME_PROFILES if item.id == game_id), None)


def get_sort_profiles(game_id: str) -> list[SortProfile]:
    game = get_game_profile(game_id)
    if not game:
        return []

    rarity = next(field for field in game.sort_fields if field.key == "rarity")
    profiles = [
        _alphabetical_profile(game_id),
        _price_profile(game_id),
        _enum_profile(
            game_id,
            "rarity",
            "Rarity",
            f"Use {game.short_name}-specific rarity categories.",
            rarity.values,
        ),
    ]

    game_specific = {
        "mtg": ("color", "Color identity", "Group MTG cards by color identity."),
        "pokemon": ("energy_type", "Energy type", "Group Pokémon cards by energy type."),
        "yugioh": ("attribute", "Card attribute", "Group Yu-Gi-Oh! cards by attribute."),
    }[game_id]
    field = next(item for item in game.sort_fields if item.key == game_specific[0])
    profiles.append(
        _enum_profile(
            game_id,
            field.key,
            game_specific[1],
            game_specific[2],
            field.values,
        )
    )
    return deepcopy(profiles)
