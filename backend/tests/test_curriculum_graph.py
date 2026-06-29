"""Unit tests for the curriculum knowledge-graph algorithms.

These exercise the pure graph functions (no database needed) on a synthetic
graph that mirrors the seeded CCE prerequisite chains, so the closure /
unlocks / critical-path logic stays correct under refactoring.
"""

from app.services.curriculum_graph_service import _longest_chain, _transitive


# Synthetic prerequisite DAG (ids stand in for course codes), mirroring the seed:
#   CCE210 -> CCE270 -> CCE300 -> CCE400 -> CCE410
#   CCE200 -> CCE250 -> CCE310 -> CCE400
#   CCE200 -> CCE220 -> CCE290 ; CCE210 -> {230,240,280}
PREREQ_OF = {
    410: {400}, 400: {300, 310}, 300: {270}, 270: {210},
    310: {250}, 250: {200}, 220: {200}, 290: {220},
    230: {210}, 240: {210}, 280: {210},
}


def _build_unlocks(prereq_of):
    unlocks: dict[int, set[int]] = {}
    for course, prereqs in prereq_of.items():
        for p in prereqs:
            unlocks.setdefault(p, set()).add(course)
    return unlocks


def test_transitive_prerequisite_closure():
    closure = _transitive(PREREQ_OF, 410)
    assert closure == {400, 300, 310, 270, 210, 250, 200}


def test_transitive_unlocks():
    unlocks = _build_unlocks(PREREQ_OF)
    assert {230, 240, 270, 280, 300, 400, 410} <= _transitive(unlocks, 210)


def test_bottleneck_ordering():
    unlocks = _build_unlocks(PREREQ_OF)
    # Data Structures (210) gates more of the curriculum than Digital Logic (200).
    assert len(_transitive(unlocks, 210)) > len(_transitive(unlocks, 200))


def test_critical_path_length_and_shape():
    nodes = set(PREREQ_OF) | {200, 210}
    length, path = _longest_chain(PREREQ_OF, nodes)
    assert length == 5
    # path runs root-prerequisite -> ... -> deepest course
    assert path[0] in (200, 210)
    assert path[-1] == 410


def test_no_prereqs_is_empty_closure():
    assert _transitive(PREREQ_OF, 200) == set()
