import type { FOOD_CATEGORIES } from "./validation";

/** Suggestions for the food item picker. Donors can still type anything, or pick "Other". */
export const FOODS: Record<(typeof FOOD_CATEGORIES)[number], string[]> = {
  Cereals: ["Rice", "Maize flour (unga)", "Wheat flour", "Maize grains", "Millet flour (wimbi)", "Sorghum", "Porridge flour", "Oats", "Spaghetti / pasta", "Beans", "Green grams (ndengu)", "Lentils", "Cowpeas (kunde seeds)", "Githeri mix"],
  Vegetables: ["Sukuma wiki (kale)", "Cabbages", "Spinach", "Managu", "Terere", "Kunde leaves", "Tomatoes", "Onions", "Carrots", "Potatoes", "Sweet potatoes", "Arrowroots", "Cassava", "Pumpkin", "Green peppers", "Green beans", "Peas", "Dhania"],
  Fruits: ["Bananas", "Mangoes", "Oranges", "Avocados", "Pineapples", "Watermelons", "Pawpaw", "Apples", "Passion fruit", "Tangerines", "Lemons", "Guavas"],
  Dairy: ["Fresh milk", "Long-life (UHT) milk", "Powdered milk", "Yoghurt", "Mala (fermented milk)", "Cheese", "Butter", "Ghee"],
  "Baked Goods": ["Bread", "Mandazi", "Chapati", "Buns", "Scones", "Queen cakes", "Cakes", "Biscuits", "Doughnuts"],
  "Canned Foods": ["Baked beans", "Tomato paste", "Tuna", "Sardines", "Sweetcorn", "Garden peas", "Corned beef", "Coconut milk", "Canned fruit"],
  "Meat & Poultry": ["Chicken", "Beef", "Goat meat", "Minced meat", "Fish (tilapia)", "Omena", "Sausages", "Liver", "Eggs"],
  Other: ["Cooking oil", "Sugar", "Salt", "Tea leaves", "Prepared meals", "Peanut butter", "Baby food", "Juice", "Drinking water"],
};

export const OTHER_FOOD = "Other";
