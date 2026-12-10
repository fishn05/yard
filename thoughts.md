# redirection
yard is primarily a "discovery" website, it does not handle the payments nor the delivery of the equipments (and veneus). These should be handled by the business and the customer themselves.

For yard to be profitable, there will be a "cut" per booking. 

For future "expansions" we could implement stripe or something similar to handle the pricing ourselves, but due to the nature of filipinos and online payments, this may just be optional.

This is not a "demo website" its the MVP for yard

# landing page
the landing page should keep/contain the following:
- it should keep the existing hero venues, rental, plan both, along side the "search" bar looking thing.
- keep the explore nearby component, however it should redirect to the map page instead

# map page
the map page should have the option to:
- sort by venues or equipments
- have a dedicated search option 

# equipment/venue full page
This is the page where an equipment/venue has been selected
the following should be reevaluated:
- policies, delivery and care
this should be optional as the people that will be hanlding this is the business themselve,s they can opt to not adding one at all.
- 7-day stock preview
i dont know what the hell is this about, its better to have a "calendar" in which its still available man

# remove
completely remove these pages/components:
- venues and equipments pages, all things connected to this should be redirected straight to the map page

# add 
- the needed authentication layer for "saves" and orders
auth pages + stuff for this
- caching 
- a "business page" for the businesses that lists their stuff, they can also have their own dedicated search thing or something of this sort.
this is for customers that found their stuff good so they can consider other rentals from the same business.
- privacy and policy whatever
- dedicated hosting pages (away from organizer pages) this would require a separation of concern for businesses and organizer accounts
