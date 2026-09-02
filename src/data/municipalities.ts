export type Municipality = {
  id: string; // "CA:los-angeles"
  state: string;
  name: string;
};

const raw: Record<string, string[]> = {
  CA: ["Los Angeles", "San Francisco", "San Diego", "San Jose", "Oakland", "Sacramento", "Fresno", "Long Beach", "Anaheim", "Santa Monica", "Berkeley", "Pasadena"],
  TX: ["Austin", "Houston", "Dallas", "San Antonio", "Fort Worth", "El Paso", "Plano", "Arlington", "Frisco", "Lubbock", "Corpus Christi"],
  NY: ["New York City", "Buffalo", "Rochester", "Syracuse", "Albany", "Yonkers", "Ithaca", "Poughkeepsie"],
  FL: ["Miami", "Orlando", "Tampa", "Jacksonville", "St. Petersburg", "Fort Lauderdale", "Tallahassee", "Gainesville", "Key West"],
  IL: ["Chicago", "Aurora", "Naperville", "Rockford", "Springfield", "Peoria", "Evanston"],
  PA: ["Philadelphia", "Pittsburgh", "Allentown", "Erie", "Reading", "Lancaster", "Bethlehem"],
  OH: ["Columbus", "Cleveland", "Cincinnati", "Toledo", "Akron", "Dayton"],
  GA: ["Atlanta", "Augusta", "Savannah", "Athens", "Columbus", "Macon"],
  NC: ["Charlotte", "Raleigh", "Durham", "Greensboro", "Asheville", "Wilmington"],
  MI: ["Detroit", "Grand Rapids", "Ann Arbor", "Lansing", "Kalamazoo", "Traverse City"],
  WA: ["Seattle", "Spokane", "Tacoma", "Bellevue", "Olympia", "Bellingham"],
  MA: ["Boston", "Cambridge", "Worcester", "Springfield", "Somerville", "Salem"],
  CO: ["Denver", "Boulder", "Colorado Springs", "Fort Collins", "Aspen", "Durango"],
  AZ: ["Phoenix", "Tucson", "Mesa", "Chandler", "Scottsdale", "Flagstaff"],
  OR: ["Portland", "Eugene", "Salem", "Bend", "Ashland"],
  NV: ["Las Vegas", "Reno", "Henderson", "Carson City"],
  MN: ["Minneapolis", "St. Paul", "Duluth", "Rochester"],
  WI: ["Milwaukee", "Madison", "Green Bay", "Eau Claire"],
  MO: ["Kansas City", "St. Louis", "Springfield", "Columbia"],
  IN: ["Indianapolis", "Fort Wayne", "Bloomington", "South Bend"],
  TN: ["Nashville", "Memphis", "Knoxville", "Chattanooga"],
  VA: ["Virginia Beach", "Richmond", "Norfolk", "Alexandria", "Arlington"],
  MD: ["Baltimore", "Annapolis", "Frederick", "Rockville"],
  NJ: ["Newark", "Jersey City", "Princeton", "Atlantic City", "Hoboken"],
  CT: ["Hartford", "New Haven", "Bridgeport", "Stamford"],
  UT: ["Salt Lake City", "Provo", "Park City", "Ogden"],
  NM: ["Albuquerque", "Santa Fe", "Las Cruces"],
  OK: ["Oklahoma City", "Tulsa", "Norman"],
  LA: ["New Orleans", "Baton Rouge", "Shreveport", "Lafayette"],
  KY: ["Louisville", "Lexington", "Bowling Green"],
  AL: ["Birmingham", "Huntsville", "Mobile", "Montgomery"],
  SC: ["Charleston", "Columbia", "Greenville", "Myrtle Beach"],
  IA: ["Des Moines", "Cedar Rapids", "Iowa City"],
  KS: ["Wichita", "Topeka", "Kansas City", "Lawrence"],
  NE: ["Omaha", "Lincoln"],
  AR: ["Little Rock", "Fayetteville", "Fort Smith"],
  MS: ["Jackson", "Gulfport", "Oxford"],
  WV: ["Charleston", "Morgantown", "Huntington"],
  NH: ["Manchester", "Concord", "Portsmouth"],
  VT: ["Burlington", "Montpelier"],
  ME: ["Portland", "Bangor", "Augusta"],
  RI: ["Providence", "Newport"],
  DE: ["Wilmington", "Dover"],
  ID: ["Boise", "Idaho Falls", "Coeur d'Alene"],
  MT: ["Billings", "Missoula", "Bozeman"],
  WY: ["Cheyenne", "Jackson", "Casper"],
  ND: ["Fargo", "Bismarck"],
  SD: ["Sioux Falls", "Rapid City"],
  AK: ["Anchorage", "Juneau", "Fairbanks"],
  HI: ["Honolulu", "Hilo", "Kailua"],
  DC: ["Washington"],
};

export const MUNICIPALITIES: Municipality[] = Object.entries(raw).flatMap(
  ([state, names]) =>
    names.map((name) => ({
      id: `${state}:${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      state,
      name,
    })),
);

export function municipalitiesForState(state: string): Municipality[] {
  return MUNICIPALITIES.filter((m) => m.state === state).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}
