const basicAuth = require("express-basic-auth");

const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");

const app = express();
app.use(
  basicAuth({
    users: { charyvik12: "VCha36713!" }, // username:password
    challenge: true
  })
);
const path = require("path");
app.use(express.static(path.join(__dirname, "public")));


// Allow your IIS site (http://localhost) to call this API
app.use(cors({ origin: ["http://localhost"] }));

const pool = mysql.createPool({
  host: "localhost",
  user: "root",       // e.g. "root"
  password: "HippoPand@37!",
  database: "nba",      // e.g. "nba"
  waitForConnections: true,
  connectionLimit: 10,
});

// Test route (quick sanity check)
app.get("/api/health", (req, res) => res.json({ ok: true }));

// Last 7 days games
app.get("/api/games/recent", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        DATE_FORMAT(g.game_date, '%Y-%m-%d') AS game_date,
        at.name AS away_team,
        g.away_pts,
        ht.name AS home_team,
        g.home_pts
      FROM games g
      JOIN teams ht ON ht.team_id = g.home_team_id
      JOIN teams at ON at.team_id = g.away_team_id
      WHERE g.game_date >= CURDATE() - INTERVAL 7 DAY
      ORDER BY g.game_date DESC;
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err.message || err) });
  }
});
// Player stats (basic table)
app.get("/api/players", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
  p.nba_player_id,
  p.name,
  t.name AS team,
  p.pts,
  p.ast,
  p.reb,
  p.blk,
  p.stl,
  p.eff,
  p.plusminus
FROM players p
JOIN teams t ON t.team_id = p.team_id
WHERE p.pts IS NOT NULL
  AND p.pts > 0
ORDER BY p.pts DESC;

    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err.message || err) });
  }
});
// Dashboard summary cards
app.get("/api/summary", async (req, res) => {
  try {
    // Games last 7 days
    const [[gamesRow]] = await pool.query(`
      SELECT COUNT(*) AS games_last_7
      FROM games
      WHERE game_date >= CURDATE() - INTERVAL 7 DAY;
    `);

    // Avg total points (only games with both scores)
    const [[avgPtsRow]] = await pool.query(`
      SELECT ROUND(AVG(home_pts + away_pts), 1) AS avg_total_points
      FROM games
      WHERE game_date >= CURDATE() - INTERVAL 7 DAY
        AND home_pts IS NOT NULL
        AND away_pts IS NOT NULL;
    `);

    // Home win % (only games with both scores)
    const [[homeWinRow]] = await pool.query(`
      SELECT ROUND(
        100 * AVG(CASE WHEN home_pts > away_pts THEN 1 ELSE 0 END),
        1
      ) AS home_win_pct
      FROM games
      WHERE game_date >= CURDATE() - INTERVAL 7 DAY
        AND home_pts IS NOT NULL
        AND away_pts IS NOT NULL;
    `);

    // Top scorer (by PTS from players table)
    const [[topScorerRow]] = await pool.query(`
      SELECT p.name, t.name AS team, p.pts
      FROM players p
      JOIN teams t ON t.team_id = p.team_id
      WHERE p.pts IS NOT NULL
      ORDER BY p.pts DESC
      LIMIT 1;
    `);

    res.json({
      games_last_7: gamesRow.games_last_7 ?? 0,
      avg_total_points: avgPtsRow.avg_total_points ?? null,
      home_win_pct: homeWinRow.home_win_pct ?? null,
      top_scorer: topScorerRow
        ? { name: topScorerRow.name, team: topScorerRow.team, pts: topScorerRow.pts }
        : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err.message || err) });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => console.log(`Server on ${PORT}`));




