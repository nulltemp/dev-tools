import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import JsonLd from "./JsonLd";
import ToolPage from "./ToolPage";
import { SITE_DESCRIPTION, SITE_NAME, siteJsonLd, toolsByCategory } from "./tools";

export default function Home() {
  return (
    <ToolPage title={SITE_NAME} description={SITE_DESCRIPTION}>
      <JsonLd data={siteJsonLd()} />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {toolsByCategory.map((category) => (
          <section key={category.id} aria-labelledby={`category-${category.id}`}>
            <Typography variant="h2" id={`category-${category.id}`} sx={{ mb: 1.5 }}>
              {category.name}
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))",
                gap: 2,
              }}
            >
              {category.tools.map((tool) => (
                <Card
                  key={tool.href}
                  variant="outlined"
                  sx={{
                    transition: "border-color 0.2s",
                    "&:hover": { borderColor: "primary.main" },
                  }}
                >
                  <CardActionArea href={tool.href} sx={{ height: "100%" }}>
                    <CardContent>
                      <Typography variant="h3" sx={{ color: "primary.main", mb: 0.5 }}>
                        {tool.name}
                      </Typography>
                      <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {tool.description}
                      </Typography>
                    </CardContent>
                  </CardActionArea>
                </Card>
              ))}
            </Box>
          </section>
        ))}
      </Box>
    </ToolPage>
  );
}
