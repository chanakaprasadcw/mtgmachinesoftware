"""Calculate twenty contiguous A-Z output groups from live game catalogs.

The algorithm joins exactly six adjacent letter pairs with the lowest combined
catalog volume. The remaining fourteen letters receive individual outputs,
producing twenty deterministic output groups in total.

This is a development utility, not a runtime dependency. Run it when a game
catalog changes and review the proposed groups before updating the game profile.
"""

from __future__ import annotations

import argparse
import json
import string
import time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import httpx


LETTERS = tuple(string.ascii_uppercase)
SCRYFALL_SEARCH = "https://api.scryfall.com/cards/search"
POKEMON_CARDS = "https://api.pokemontcg.io/v2/cards"
YUGIOH_CARDS = "https://db.ygoprodeck.com/api/v7/cardinfo.php"


def get_with_backoff(
    client: httpx.Client,
    url: str,
    *,
    params: dict | None = None,
    headers: dict | None = None,
) -> httpx.Response:
    for attempt in range(6):
        response = client.get(url, params=params, headers=headers)
        if response.status_code not in {429, 500, 502, 503, 504}:
            return response
        retry_after = float(response.headers.get("Retry-After", 1.5))
        time.sleep(max(retry_after, 1.5) * (attempt + 1))
    response.raise_for_status()
    return response


def scryfall_counts(client: httpx.Client) -> dict[str, int]:
    counts: dict[str, int] = {}
    headers = {
        "Accept": "application/json",
        "User-Agent": "CardFlowCatalogAnalysis/0.1",
    }
    for letter in LETTERS:
        response = get_with_backoff(
            client,
            SCRYFALL_SEARCH,
            params={"q": f"game:paper name:/^{letter}/", "unique": "cards"},
            headers=headers,
        )
        if response.status_code == 404:
            counts[letter] = 0
        else:
            response.raise_for_status()
            counts[letter] = int(response.json()["total_cards"])
        time.sleep(0.30)
    return counts


def pokemon_counts(client: httpx.Client) -> dict[str, int]:
    def fetch(letter: str) -> tuple[str, int]:
        response = get_with_backoff(
            client,
            POKEMON_CARDS,
            params={"q": f"name:{letter}*", "pageSize": 1, "select": "name"},
        )
        response.raise_for_status()
        return letter, int(response.json()["totalCount"])

    # The public endpoint is high-latency without an API key. A small bounded
    # worker pool keeps this one-time analysis practical without creating a
    # burst that would be unfriendly to the service.
    with ThreadPoolExecutor(max_workers=4) as executor:
        return dict(executor.map(fetch, LETTERS))


def yugioh_counts(client: httpx.Client) -> dict[str, int]:
    response = get_with_backoff(client, YUGIOH_CARDS)
    response.raise_for_status()
    counts = dict.fromkeys(LETTERS, 0)
    for item in response.json()["data"]:
        name = str(item.get("name", "")).strip().upper()
        if name and name[0] in counts:
            counts[name[0]] += 1
    return counts


def balanced_twenty_groups(counts: dict[str, int]) -> list[str]:
    """Select six disjoint adjacent pairs with minimum combined volume."""

    @lru_cache(maxsize=None)
    def solve(index: int, pairs_remaining: int) -> tuple[int, tuple[int, ...]]:
        if index >= len(LETTERS):
            return (0, ()) if pairs_remaining == 0 else (10**12, ())

        single_cost, single_pairs = solve(index + 1, pairs_remaining)
        best = (single_cost, single_pairs)

        if pairs_remaining and index + 1 < len(LETTERS):
            rest_cost, rest_pairs = solve(index + 2, pairs_remaining - 1)
            pair_cost = counts[LETTERS[index]] + counts[LETTERS[index + 1]]
            candidate = (pair_cost + rest_cost, (index, *rest_pairs))
            if candidate[0] < best[0]:
                best = candidate
        return best

    _, paired_starts = solve(0, 6)
    paired = set(paired_starts)
    groups: list[str] = []
    index = 0
    while index < len(LETTERS):
        if index in paired:
            groups.append(f"{LETTERS[index]}-{LETTERS[index + 1]}")
            index += 2
        else:
            groups.append(LETTERS[index])
            index += 1
    if len(groups) != 20:
        raise RuntimeError(f"Expected 20 groups, received {len(groups)}")
    return groups


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--game",
        choices=("mtg", "pokemon", "yugioh", "all"),
        default="all",
    )
    args = parser.parse_args()

    readers = {
        "mtg": scryfall_counts,
        "pokemon": pokemon_counts,
        "yugioh": yugioh_counts,
    }
    selected = readers if args.game == "all" else {args.game: readers[args.game]}
    result = {}
    with httpx.Client(timeout=90, follow_redirects=True) as client:
        for game_id, reader in selected.items():
            counts = reader(client)
            result[game_id] = {
                "counts": counts,
                "groups": balanced_twenty_groups(counts),
            }
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
