"""Check the organizer ZIP without extracting or publishing its contents."""

import argparse
import json
from datetime import datetime
from pathlib import Path, PurePosixPath
from zipfile import BadZipFile, ZipFile


def read_json(archive, filename):
    matches = [
        entry for entry in archive.infolist()
        if PurePosixPath(entry.filename).name == filename
    ]
    if len(matches) != 1:
        raise ValueError(f"Expected one {filename} in the archive, found {len(matches)}.")
    return json.loads(archive.read(matches[0]).decode("utf-8-sig"))


def required_text(record, field, location):
    value = record.get(field)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{location} needs a nonempty {field}.")
    return value


def check_pack(path):
    with ZipFile(path) as archive:
        journey = read_json(archive, "stations.json")
        graduates = read_json(archive, "mock_graduates.json")

    if not isinstance(journey, dict) or not isinstance(journey.get("meta"), dict):
        raise ValueError("stations.json needs journey metadata.")
    if journey["meta"].get("timezone") != "Asia/Riyadh":
        raise ValueError("The demo schedule expects Asia/Riyadh.")

    stations = journey.get("stations")
    if not isinstance(stations, list) or len(stations) != 11:
        raise ValueError("The hackathon journey must contain 11 stations.")

    orders = []
    station_ids = set()
    for index, station in enumerate(stations, 1):
        location = f"Station record {index}"
        if not isinstance(station, dict):
            raise ValueError(f"{location} must be an object.")
        station_id = required_text(station, "id", location)
        if station_id in station_ids:
            raise ValueError(f"{location} has a duplicate station ID.")
        station_ids.add(station_id)
        order = station.get("order")
        if type(order) is not int:
            raise ValueError(f"{location} needs an integer order.")
        orders.append(order)
        required_text(station, "title", location)
        opens = datetime.fromisoformat(required_text(station, "opens_at", location))
        closes = datetime.fromisoformat(required_text(station, "closes_at", location))
        if opens.tzinfo is not None or closes.tzinfo is not None:
            raise ValueError(f"{location} must use local times in the schedule timezone.")
        if closes < opens:
            raise ValueError(f"{location} closes before it opens.")
    if sorted(orders) != list(range(1, 12)):
        raise ValueError("Station orders must cover 1 through 11 once each.")

    if not isinstance(graduates, list) or not graduates:
        raise ValueError("mock_graduates.json needs a nonempty array of profiles.")
    graduate_ids = set()
    colleges = set()
    student_ids = set()
    for index, graduate in enumerate(graduates, 1):
        location = f"Graduate record {index}"
        if not isinstance(graduate, dict):
            raise ValueError(f"{location} must be an object.")
        graduate_id = required_text(graduate, "graduate_id", location)
        if graduate_id in graduate_ids:
            raise ValueError(f"{location} has a duplicate graduate_id.")
        graduate_ids.add(graduate_id)
        colleges.add(required_text(graduate, "college_code", location))
        student_ids.add(required_text(graduate, "student_id", location))
    return len(stations), len(graduates), len(colleges), len(student_ids)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="path to the organizer ZIP")
    args = parser.parse_args()
    try:
        stations, graduates, colleges, student_ids = check_pack(args.archive)
    except (OSError, ValueError, BadZipFile) as error:
        parser.exit(1, f"Pack check failed: {error}\n")
    print(f"{stations} stations, {graduates} graduates, {colleges} colleges, "
          f"{student_ids} distinct student IDs")


if __name__ == "__main__":
    main()
